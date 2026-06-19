import { page } from "fresh";
import { define } from "../../../utils.ts";
import { query } from "../../../lib/db/query.ts";
import { createOrder } from "../../../lib/domain/order.ts";

export const handler = define.handlers({
  async GET(_ctx) {
    const customers = await query<
      { id: string; name: string; customer_code: string }
    >`
      SELECT id, name, customer_code FROM customers WHERE is_active = true AND deleted_at IS NULL ORDER BY name
    `;
    return page({ customers, error: null });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    try {
      const order = await createOrder({
        customerId: form.get("customerId")?.toString() ?? "",
        dueDate: form.get("dueDate")?.toString() || undefined,
        priority: form.get("priority")?.toString() || undefined,
        contactName: form.get("contactName")?.toString() || undefined,
        contactEmail: form.get("contactEmail")?.toString() || undefined,
        notes: form.get("notes")?.toString() || undefined,
        items: [{
          serviceType: form.get("serviceType")?.toString() ?? "ngs_illumina",
          serviceName: form.get("serviceName")?.toString() ?? "",
          description: form.get("itemDescription")?.toString() || undefined,
          quantity: form.get("quantity")
            ? parseInt(form.get("quantity")!.toString())
            : 1,
          unitPrice: form.get("unitPrice")
            ? parseFloat(form.get("unitPrice")!.toString())
            : undefined,
        }],
      }, ctx.state.user!.id);
      return ctx.redirect(`/orders/${order.id}`, 303);
    } catch (err) {
      const customers = await query<
        { id: string; name: string; customer_code: string }
      >`
        SELECT id, name, customer_code FROM customers WHERE is_active = true AND deleted_at IS NULL ORDER BY name
      `;
      return page({ customers, error: (err as Error).message });
    }
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">new order</div>
          <h1 class="sams-page-title-gradient">新建订单</h1>
          <p class="sams-page-subtitle">创建测序服务订单</p>
        </div>
      </div>

      {data.error && (
        <div class="sams-alert sams-alert-error" style="margin-bottom: 1rem;">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            style="flex-shrink: 0;"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
          <span>{data.error}</span>
        </div>
      )}

      <form method="POST" style="max-width: 40rem;">
        <div class="sams-card">
          <div
            class="sams-card-body"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">客户 *</label>
                <select name="customerId" required class="sams-select">
                  <option value="">选择客户</option>
                  {data.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.customer_code})
                    </option>
                  ))}
                </select>
              </div>
              <div class="sams-field">
                <label class="sams-label">优先级</label>
                <select name="priority" class="sams-select">
                  <option value="normal">普通</option>
                  <option value="high">高</option>
                  <option value="urgent">加急</option>
                  <option value="low">低</option>
                </select>
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">交期</label>
                <input name="dueDate" type="date" class="sams-input" />
              </div>
              <div class="sams-field">
                <label class="sams-label">联系人</label>
                <input name="contactName" class="sams-input" />
              </div>
            </div>

            <div class="sams-divider" />

            <div style="font-weight: 600; font-size: 0.9rem; margin-bottom: 0.25rem;">
              服务项目
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">服务类型</label>
                <select name="serviceType" class="sams-select">
                  <option value="ngs_illumina">NGS Illumina</option>
                  <option value="ngs_mgi">NGS MGI</option>
                  <option value="pacbio">PacBio</option>
                  <option value="nanopore">Nanopore</option>
                  <option value="sanger">Sanger</option>
                  <option value="bioinformatics">生信分析</option>
                  <option value="library_prep">建库</option>
                </select>
              </div>
              <div class="sams-field">
                <label class="sams-label">服务名称 *</label>
                <input
                  name="serviceName"
                  required
                  class="sams-input"
                  placeholder="如: 全基因组测序 30X"
                />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">数量</label>
                <input
                  name="quantity"
                  type="number"
                  value="1"
                  min="1"
                  class="sams-input"
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">单价</label>
                <input
                  name="unitPrice"
                  type="number"
                  step="0.01"
                  class="sams-input"
                />
              </div>
            </div>

            <div class="sams-field">
              <label class="sams-label">备注</label>
              <textarea name="notes" rows={3} class="sams-textarea"></textarea>
            </div>

            <div class="sams-divider" />

            <div style="display: flex; gap: 0.75rem;">
              <button type="submit" class="sams-btn sams-btn-primary">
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
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                创建订单
              </button>
              <a href="/orders" class="sams-btn sams-btn-ghost">取消</a>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
});
