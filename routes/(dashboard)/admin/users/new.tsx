import { page } from "fresh";
import { define } from "../../../../utils.ts";
import { createUser, getAllRoles } from "../../../../lib/domain/user.ts";

export const handler = define.handlers({
  async GET(_ctx) {
    const roles = await getAllRoles();
    return page({ error: null, roles, values: null });
  },

  async POST(ctx) {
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
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">new user</div>
          <h1 class="sams-page-title-gradient">新建用户</h1>
          <p class="sams-page-subtitle">创建系统账号并分配角色</p>
        </div>
      </div>

      {error && (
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
          <span>{error}</span>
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
                <label class="sams-label">用户名 *</label>
                <input
                  name="username"
                  required
                  class="sams-input"
                  value={values?.username ?? ""}
                  placeholder="英文字母、数字"
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">显示名 *</label>
                <input
                  name="displayName"
                  required
                  class="sams-input"
                  value={values?.displayName ?? ""}
                  placeholder="中文姓名"
                />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">邮箱 *</label>
                <input
                  name="email"
                  type="email"
                  required
                  class="sams-input"
                  value={values?.email ?? ""}
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">密码 *</label>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  class="sams-input"
                  placeholder="至少 8 个字符"
                />
              </div>
            </div>

            <div class="sams-field">
              <label class="sams-label">角色 *</label>
              <select name="role" required class="sams-select">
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
                创建用户
              </button>
              <a href="/admin/users" class="sams-btn sams-btn-ghost">取消</a>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
});
