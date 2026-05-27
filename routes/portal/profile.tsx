import { page } from "fresh";
import { define } from "../../utils.ts";
import { queryOne, execute } from "../../lib/db/query.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const customer = await queryOne<{
      id: string; name: string; contact_name: string | null;
      contact_email: string | null; contact_phone: string | null; notes: string | null;
    }>`
      SELECT id, name, contact_name, contact_email, contact_phone, notes
      FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    return page({ customer, success: false, error: null });
  },

  async POST(ctx) {
    const user = ctx.state.user!;
    const form = await ctx.req.formData();
    const displayName = form.get("displayName")?.toString().trim() ?? "";
    const companyName = form.get("companyName")?.toString().trim() ?? "";
    const contactPhone = form.get("contactPhone")?.toString().trim() || null;
    const notes = form.get("notes")?.toString().trim() || null;

    if (!displayName || !companyName) {
      const customer = await queryOne<{ id: string; name: string; contact_name: string | null; contact_email: string | null; contact_phone: string | null; notes: string | null }>`
        SELECT id, name, contact_name, contact_email, contact_phone, notes FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
      `;
      return page({ customer, success: false, error: "姓名和单位名称为必填项" });
    }

    await execute`
      UPDATE users SET display_name = ${displayName}, updated_at = now() WHERE id = ${user.id}
    `;
    await execute`
      UPDATE customers SET name = ${companyName}, contact_name = ${displayName},
        contact_phone = ${contactPhone}, notes = ${notes}, updated_at = now(), updated_by = ${user.id}
      WHERE user_id = ${user.id}
    `;

    const customer = await queryOne<{ id: string; name: string; contact_name: string | null; contact_email: string | null; contact_phone: string | null; notes: string | null }>`
      SELECT id, name, contact_name, contact_email, contact_phone, notes FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    return page({ customer, success: true, error: null });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { customer, success, error } = data as {
    customer: { id: string; name: string; contact_name: string | null; contact_email: string | null; contact_phone: string | null; notes: string | null } | null;
    success: boolean; error: string | null;
  };

  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">profile</div>
          <h1 class="sams-page-title-gradient">个人信息</h1>
          <p class="sams-page-subtitle">更新您的联系方式和单位信息</p>
        </div>
      </div>

      {success && (
        <div class="sams-alert sams-alert-success" style="margin-bottom: 1rem;">
          <span>信息已更新</span>
        </div>
      )}
      {error && (
        <div class="sams-alert sams-alert-error" style="margin-bottom: 1rem;">
          <span>{error}</span>
        </div>
      )}

      <form method="POST" style="max-width: 36rem;">
        <div class="sams-card">
          <div class="sams-card-body" style="display: flex; flex-direction: column; gap: 1rem;">
            <div class="sams-field">
              <label class="sams-label">您的姓名 *</label>
              <input name="displayName" required class="sams-input" value={customer?.contact_name ?? ""} />
            </div>
            <div class="sams-field">
              <label class="sams-label">所在单位 / 公司 *</label>
              <input name="companyName" required class="sams-input" value={customer?.name ?? ""} />
            </div>
            <div class="sams-field">
              <label class="sams-label">联系电话</label>
              <input name="contactPhone" type="tel" class="sams-input" value={customer?.contact_phone ?? ""} />
            </div>
            <div class="sams-field">
              <label class="sams-label">备注</label>
              <textarea name="notes" rows={3} class="sams-textarea">{customer?.notes ?? ""}</textarea>
            </div>
            <div class="sams-divider" />
            <div>
              <button type="submit" class="sams-btn sams-btn-primary">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                保存更改
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
});
