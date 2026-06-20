import { page } from "fresh";
import { define } from "../../../../utils.ts";
import { getCustomerById } from "../../../../lib/domain/customer.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const customer = await getCustomerById(ctx.params.id);
    return page({ customer });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { customer } = data;
  return (
    <div>
      {/* Page header */}
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            customer detail
          </div>
          <h1 class="text-2xl font-bold">{customer.name}</h1>
          <p class="text-sm text-base-content/60">
            <span class="font-mono">{customer.customerCode}</span>
          </p>
        </div>
        <a
          href={`/customers/${customer.id}/edit`}
          class="btn btn-primary"
        >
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
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
          编辑
        </a>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem;">
        {/* Basic info */}
        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold">
            <span style="font-weight: 600; font-size: 0.9rem;">基本信息</span>
          </div>
          <div class="p-4">
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">类型</span>
              <span class="text-sm font-medium">{customer.type}</span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">合同类型</span>
              <span class="text-sm font-medium">
                {customer.contractType ?? "—"}
              </span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">状态</span>
              <span class="text-sm font-medium">
                <span
                  class={`badge ${
                    customer.isActive ? "badge-success" : "badge-ghost"
                  }`}
                >
                  {customer.isActive ? "活跃" : "停用"}
                </span>
              </span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">备注</span>
              <span class="text-sm font-medium">{customer.notes ?? "—"}</span>
            </div>
          </div>
        </div>

        {/* Contact info */}
        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold">
            <span style="font-weight: 600; font-size: 0.9rem;">联系信息</span>
          </div>
          <div class="p-4">
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">联系人</span>
              <span class="text-sm font-medium">
                {customer.contactName ?? "—"}
              </span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">邮箱</span>
              <span class="text-sm font-medium">
                {customer.contactEmail ?? "—"}
              </span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">电话</span>
              <span class="text-sm font-medium">
                {customer.contactPhone ?? "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Contacts list */}
        <div
          class="card bg-base-100 border border-base-300"
          style="grid-column: 1 / -1;"
        >
          <div class="p-4 border-b border-base-300 font-semibold">
            <span style="font-weight: 600; font-size: 0.9rem;">联系人列表</span>
          </div>
          {customer.contacts.length === 0
            ? (
              <div class="p-4">
                <div
                  class="flex flex-col items-center gap-2 py-8 text-base-content/40"
                  style="padding: 1rem;"
                >
                  <span>暂无联系人</span>
                </div>
              </div>
            )
            : (
              <table class="table table-zebra">
                <thead>
                  <tr>
                    <th>姓名</th>
                    <th>角色</th>
                    <th>邮箱</th>
                    <th>电话</th>
                  </tr>
                </thead>
                <tbody>
                  {customer.contacts.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span style="font-weight: 500;">{c.name}</span>
                        {c.isPrimary && (
                          <span
                            class="badge badge-info"
                            style="margin-left: 0.5rem;"
                          >
                            主要
                          </span>
                        )}
                      </td>
                      <td style="color: var(--muted);">{c.role ?? "—"}</td>
                      <td style="font-size: 0.82rem; color: var(--muted);">
                        {c.email ?? "—"}
                      </td>
                      <td style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: var(--muted);">
                        {c.phone ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
      </div>
    </div>
  );
});
