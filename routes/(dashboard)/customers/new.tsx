import { page } from "fresh";
import { define } from "../../../utils.ts";
import { createCustomer } from "../../../lib/domain/customer.ts";

export const handler = define.handlers({
  GET(_ctx) {
    return page({ error: null });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    try {
      const customer = await createCustomer({
        name: form.get("name")?.toString() ?? "",
        type: form.get("type")?.toString() || undefined,
        contactName: form.get("contactName")?.toString() || undefined,
        contactEmail: form.get("contactEmail")?.toString() || undefined,
        contactPhone: form.get("contactPhone")?.toString() || undefined,
        notes: form.get("notes")?.toString() || undefined,
      }, ctx.state.user!.id);
      return ctx.redirect(`/customers/${customer.id}`, 303);
    } catch (err) {
      return page({ error: (err as Error).message });
    }
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            new customer
          </div>
          <h1 class="text-2xl font-bold gradient-title">新建客户</h1>
          <p class="text-sm text-base-content/60">添加测序服务客户</p>
        </div>
      </div>

      {data.error && (
        <div class="alert alert-error" style="margin-bottom: 1rem;">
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

      <form method="POST" f-client-nav={false} style="max-width: 40rem;">
        <div class="card bg-base-100 border border-base-300">
          <div
            class="p-4"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">客户名称 *</span>
                </label>
                <input
                  name="name"
                  required
                  class="input input-bordered w-full"
                />
              </div>
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">类型</span>
                </label>
                <select name="type" class="select select-bordered">
                  <option value="standard">标准</option>
                  <option value="academic">学术</option>
                  <option value="government">政府</option>
                  <option value="internal">内部</option>
                </select>
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">联系人</span>
                </label>
                <input name="contactName" class="input input-bordered w-full" />
              </div>
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">邮箱</span>
                </label>
                <input
                  name="contactEmail"
                  type="email"
                  class="input input-bordered w-full"
                />
              </div>
            </div>

            <div class="fieldset">
              <label class="label">
                <span class="label-text">电话</span>
              </label>
              <input name="contactPhone" class="input input-bordered w-full" />
            </div>

            <div class="fieldset">
              <label class="label">
                <span class="label-text">备注</span>
              </label>
              <textarea
                name="notes"
                rows={3}
                class="textarea textarea-bordered w-full"
              >
              </textarea>
            </div>

            <div class="divider" />

            <div style="display: flex; gap: 0.75rem;">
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
                创建客户
              </button>
              <a href="/customers" class="btn btn-ghost">取消</a>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
});
