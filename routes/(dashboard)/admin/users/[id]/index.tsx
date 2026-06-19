import { page } from "fresh";
import { define } from "../../../../../utils.ts";
import {
  deleteUser,
  getAllRoles,
  getUserById,
  restoreUser,
  toggleUserActive,
  updateUser,
} from "../../../../../lib/domain/user.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = await getUserById(ctx.params.id, true);
    const roles = await getAllRoles();
    return page({ user, roles, error: null });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    const intent = form.get("intent")?.toString();

    try {
      if (intent === "toggle-active") {
        const isActive = form.get("is_active")?.toString() === "true";
        await toggleUserActive(ctx.params.id, isActive, ctx.state.user!.id);
        return ctx.redirect(`/admin/users/${ctx.params.id}`, 303);
      }

      if (intent === "delete") {
        await deleteUser(ctx.params.id, ctx.state.user!.id);
        return ctx.redirect("/admin/users", 303);
      }

      if (intent === "restore") {
        await restoreUser(ctx.params.id, ctx.state.user!.id);
        return ctx.redirect(`/admin/users/${ctx.params.id}`, 303);
      }

      if (intent === "update") {
        const password = form.get("password")?.toString() ?? "";
        await updateUser(
          ctx.params.id,
          {
            email: form.get("email")?.toString(),
            displayName: form.get("displayName")?.toString(),
            password: password || undefined,
            role: form.get("role")?.toString(),
          },
          ctx.state.user!.id,
        );
        return ctx.redirect(`/admin/users/${ctx.params.id}`, 303);
      }

      return ctx.redirect(`/admin/users/${ctx.params.id}`);
    } catch (err) {
      const user = await getUserById(ctx.params.id, true);
      const roles = await getAllRoles();
      return page({ user, roles, error: (err as Error).message });
    }
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { user, roles, error } = data;
  const currentRole = user.roles[0] ?? "";

  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">user detail</div>
          <h1 class="sams-page-title">{user.displayName}</h1>
          <p class="sams-page-subtitle">
            <span class="sams-mono">{user.username}</span>
          </p>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          {user.isDeleted
            ? (
              <form method="POST" style="display: inline;">
                <input type="hidden" name="intent" value="restore" />
                <button
                  type="submit"
                  class="sams-btn sams-btn-primary"
                  onclick="return confirm('确定要恢复该用户吗？')"
                >
                  恢复用户
                </button>
              </form>
            )
            : (
              <>
                <form method="POST" style="display: inline;">
                  <input type="hidden" name="intent" value="toggle-active" />
                  <input
                    type="hidden"
                    name="is_active"
                    value={user.isActive ? "false" : "true"}
                  />
                  <button
                    type="submit"
                    class={`sams-btn ${
                      user.isActive ? "sams-btn-danger" : "sams-btn-primary"
                    }`}
                  >
                    {user.isActive ? "禁用账号" : "启用账号"}
                  </button>
                </form>
                <form method="POST" style="display: inline;">
                  <input type="hidden" name="intent" value="delete" />
                  <button
                    type="submit"
                    class="sams-btn sams-btn-danger"
                    onclick="return confirm('确定要删除该用户吗？删除后该用户将无法登录。')"
                  >
                    删除用户
                  </button>
                </form>
              </>
            )}
        </div>
      </div>

      {error && (
        <div class="sams-alert sams-alert-error" style="margin-bottom: 1rem;">
          <span>{error}</span>
        </div>
      )}

      <div
        style={`display: grid; grid-template-columns: ${
          user.isDeleted ? "1fr" : "1fr 1fr"
        }; gap: 1.5rem;`}
      >
        <div class="sams-card">
          <div class="sams-card-header">
            <span style="font-weight: 600; font-size: 0.9rem;">基本信息</span>
          </div>
          <div class="sams-card-body">
            <div class="sams-info-row">
              <span class="sams-info-key">用户名</span>
              <span class="sams-info-value sams-mono">{user.username}</span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">邮箱</span>
              <span class="sams-info-value">{user.email}</span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">显示名</span>
              <span class="sams-info-value">{user.displayName}</span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">状态</span>
              <span class="sams-info-value">
                <span
                  class={`sams-badge ${
                    user.isDeleted
                      ? "sams-badge-red"
                      : user.isActive
                      ? "sams-badge-green"
                      : "sams-badge-gray"
                  }`}
                >
                  {user.isDeleted ? "已删除" : user.isActive ? "启用" : "禁用"}
                </span>
              </span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">角色</span>
              <span class="sams-info-value">
                {user.roles.map((r) => (
                  <span key={r} class="sams-badge sams-badge-blue">{r}</span>
                ))}
                {user.roles.length === 0 && "—"}
              </span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">最后登录</span>
              <span class="sams-info-value">
                {user.lastLoginAt
                  ? new Date(user.lastLoginAt).toLocaleString("zh-CN")
                  : "从未登录"}
              </span>
            </div>
            <div class="sams-info-row">
              <span class="sams-info-key">创建时间</span>
              <span class="sams-info-value">
                {new Date(user.createdAt).toLocaleString("zh-CN")}
              </span>
            </div>
          </div>
        </div>

        {!user.isDeleted && (
          <div class="sams-card">
            <div class="sams-card-header">
              <span style="font-weight: 600; font-size: 0.9rem;">编辑信息</span>
            </div>
            <form method="POST">
              <input type="hidden" name="intent" value="update" />
              <div
                class="sams-card-body"
                style="display: flex; flex-direction: column; gap: 1rem;"
              >
                <div class="sams-field">
                  <label class="sams-label">显示名</label>
                  <input
                    name="displayName"
                    class="sams-input"
                    value={user.displayName}
                  />
                </div>
                <div class="sams-field">
                  <label class="sams-label">邮箱</label>
                  <input
                    name="email"
                    type="email"
                    class="sams-input"
                    value={user.email}
                  />
                </div>
                <div class="sams-field">
                  <label class="sams-label">角色</label>
                  <select name="role" class="sams-select">
                    {roles.map((r) => (
                      <option
                        key={r.name}
                        value={r.name}
                        selected={currentRole === r.name}
                      >
                        {r.description} ({r.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div class="sams-field">
                  <label class="sams-label">重置密码（留空则不修改）</label>
                  <input
                    name="password"
                    type="password"
                    class="sams-input"
                    placeholder="至少 8 个字符"
                    minLength={8}
                  />
                </div>
                <div class="sams-divider" />
                <div>
                  <button type="submit" class="sams-btn sams-btn-primary">
                    保存修改
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
});
