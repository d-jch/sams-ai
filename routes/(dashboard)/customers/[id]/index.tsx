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
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">customer detail</div>
          <h1 class="sams-page-title">{customer.name}</h1>
          <p class="sams-page-subtitle">
            <span class="sams-mono">{customer.customerCode}</span>
          </p>
        </div>
        <a
          href={`/customers/${customer.id}/edit`}
          class="sams-btn sams-btn-primary"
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
        <div class="sams-card">
          <div class="sams-card-header">
            <span style="font-weight: 600; font-size: 0.9rem;">基本信息</span>
          </div>
          <div class="sams-card-body">
            <div class="sams-info-row">
              <span class="sams-info-key">类型</span>
              <span class="sams-info-value">{customer.type}</span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">合同类型</span>
              <span class="sams-info-value">
                {customer.contractType ?? "—"}
              </span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">状态</span>
              <span class="sams-info-value">
                <span
                  class={`sams-badge ${
                    customer.isActive ? "sams-badge-green" : "sams-badge-gray"
                  }`}
                >
                  {customer.isActive ? "活跃" : "停用"}
                </span>
              </span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">备注</span>
              <span class="sams-info-value">{customer.notes ?? "—"}</span>
            </div>
          </div>
        </div>

        {/* Contact info */}
        <div class="sams-card">
          <div class="sams-card-header">
            <span style="font-weight: 600; font-size: 0.9rem;">联系信息</span>
          </div>
          <div class="sams-card-body">
            <div class="sams-info-row">
              <span class="sams-info-key">联系人</span>
              <span class="sams-info-value">{customer.contactName ?? "—"}</span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">邮箱</span>
              <span class="sams-info-value">
                {customer.contactEmail ?? "—"}
              </span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">电话</span>
              <span class="sams-info-value">
                {customer.contactPhone ?? "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Contacts list */}
        <div class="sams-card" style="grid-column: 1 / -1;">
          <div class="sams-card-header">
            <span style="font-weight: 600; font-size: 0.9rem;">联系人列表</span>
          </div>
          {customer.contacts.length === 0
            ? (
              <div class="sams-card-body">
                <div class="sams-empty" style="padding: 1rem;">
                  <span>暂无联系人</span>
                </div>
              </div>
            )
            : (
              <table class="sams-table">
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
                            class="sams-badge sams-badge-blue"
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
