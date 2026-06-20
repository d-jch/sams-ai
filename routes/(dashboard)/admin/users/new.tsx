import { page } from "fresh";
import { define } from "../../../../utils.ts";
import { createUser, getAllRoles } from "../../../../lib/domain/user.ts";
import { ForbiddenError } from "../../../../lib/errors.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(_ctx) {
    const roles = await getAllRoles();
    return page({ error: null, roles, values: null });
  },

  async POST(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "user:create")) {
      throw new ForbiddenError("user:create");
    }

    const form = await ctx.req.formData();
    const roles = await getAllRoles();

    const values = {
      username: form.get("username")?.toString() ?? "",
      email: form.get("email")?.toString() ?? "",
      displayName: form.get("displayName")?.toString() ?? "",
      role: form.get("role")?.toString() ?? "",
    };

    try {
      const user = await createUser(
        {
          username: values.username,
          email: values.email,
          password: form.get("password")?.toString() ?? "",
          displayName: values.displayName,
          role: values.role,
        },
        ctx.state.user!.id,
      );
      return ctx.redirect(`/admin/users/${user.id}`, 303);
    } catch (err) {
      return page({ error: (err as Error).message, roles, values });
    }
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { error, roles, values } = data;

  return (
    <div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            new user
          </div>
          <h1 class="text-2xl font-bold gradient-title">新建用户</h1>
          <p class="text-sm text-base-content/60">创建系统账号并分配角色</p>
        </div>
      </div>

      {error && (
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
          <span>{error}</span>
        </div>
      )}

      <form method="POST" f-client-nav={false} style="max-width: 40rem;">
        <div class="card bg-base-100 border border-base-300">
          <div
            class="p-4"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">用户名 *</span>
                </label>
                <input
                  name="username"
                  required
                  class="input input-bordered w-full"
                  value={values?.username ?? ""}
                  placeholder="英文字母、数字"
                />
              </fieldset>
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">显示名 *</span>
                </label>
                <input
                  name="displayName"
                  required
                  class="input input-bordered w-full"
                  value={values?.displayName ?? ""}
                  placeholder="中文姓名"
                />
              </fieldset>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">邮箱 *</span>
                </label>
                <input
                  name="email"
                  type="email"
                  required
                  class="input input-bordered w-full"
                  value={values?.email ?? ""}
                />
              </fieldset>
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">密码 *</span>
                </label>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  class="input input-bordered w-full"
                  placeholder="至少 8 个字符"
                />
              </fieldset>
            </div>

            <fieldset class="fieldset">
              <label class="label">
                <span class="label-text">角色 *</span>
              </label>
              <select name="role" required class="select select-bordered">
                <option value="">请选择角色</option>
                {roles.map((r) => (
                  <option
                    key={r.name}
                    value={r.name}
                    selected={values?.role === r.name}
                  >
                    {r.description} ({r.name})
                  </option>
                ))}
              </select>
            </fieldset>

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
                创建用户
              </button>
              <a href="/admin/users" class="btn btn-ghost">取消</a>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
});
