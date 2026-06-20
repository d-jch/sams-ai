import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { execute, queryOne } from "../../lib/db/query.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const customer = await queryOne<{
      id: string;
      name: string;
      contact_name: string | null;
      contact_email: string | null;
      contact_phone: string | null;
      notes: string | null;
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
      const customer = await queryOne<
        {
          id: string;
          name: string;
          contact_name: string | null;
          contact_email: string | null;
          contact_phone: string | null;
          notes: string | null;
        }
      >`
        SELECT id, name, contact_name, contact_email, contact_phone, notes FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
      `;
      return page({
        customer,
        success: false,
        error: "姓名和单位名称为必填项",
      });
    }

    await execute`
      UPDATE users SET display_name = ${displayName}, updated_at = now() WHERE id = ${user.id}
    `;
    await execute`
      UPDATE customers SET name = ${companyName}, contact_name = ${displayName},
        contact_phone = ${contactPhone}, notes = ${notes}, updated_at = now(), updated_by = ${user.id}
      WHERE user_id = ${user.id}
    `;

    const customer = await queryOne<
      {
        id: string;
        name: string;
        contact_name: string | null;
        contact_email: string | null;
        contact_phone: string | null;
        notes: string | null;
      }
    >`
      SELECT id, name, contact_name, contact_email, contact_phone, notes FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    return page({ customer, success: true, error: null });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { customer, success, error } = data as {
    customer: {
      id: string;
      name: string;
      contact_name: string | null;
      contact_email: string | null;
      contact_phone: string | null;
      notes: string | null;
    } | null;
    success: boolean;
    error: string | null;
  };

  return (
    <div>
      <Head>
        <title>个人信息 - SAMS</title>
      </Head>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            profile settings
          </div>
          <h1 class="text-2xl font-bold gradient-title">个人信息</h1>
          <p class="text-sm text-base-content/60">管理您的联系方式和单位信息</p>
        </div>
      </div>

      {success && (
        <div
          class="alert alert-success"
          style="margin-bottom: 1.25rem;"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>信息已更新</span>
        </div>
      )}
      {error && (
        <div
          class="alert alert-error"
          style="margin-bottom: 1.25rem;"
        >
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
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      <form method="POST" f-client-nav={false} style="max-width: 40rem;">
        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold">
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
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>基本信息</span>
          </div>
          <div class="p-4">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">您的姓名 *</span>
                </label>
                <input
                  name="displayName"
                  required
                  class="input input-bordered w-full"
                  placeholder="真实姓名"
                  value={customer?.contact_name ?? ""}
                />
              </fieldset>
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">所在单位 / 公司 *</span>
                </label>
                <input
                  name="companyName"
                  required
                  class="input input-bordered w-full"
                  placeholder="单位或公司全称"
                  value={customer?.name ?? ""}
                />
              </fieldset>
            </div>
            <fieldset class="fieldset">
              <label class="label">
                <span class="label-text">联系电话</span>
              </label>
              <input
                name="contactPhone"
                type="tel"
                class="input input-bordered w-full"
                placeholder="选填"
                value={customer?.contact_phone ?? ""}
              />
            </fieldset>
            <fieldset class="fieldset">
              <label class="label">
                <span class="label-text">备注</span>
              </label>
              <textarea
                name="notes"
                rows={3}
                class="textarea textarea-bordered w-full"
                placeholder="其他需要备注的信息"
              >
                {customer?.notes ?? ""}
              </textarea>
            </fieldset>
          </div>
        </div>

        <div style="display: flex; gap: 0.75rem; align-items: center;">
          <button type="submit" class="btn btn-primary">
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
            保存更改
          </button>
          <span style="font-size: 0.75rem; color: var(--muted);">
            * 为必填项
          </span>
        </div>
      </form>
    </div>
  );
});
