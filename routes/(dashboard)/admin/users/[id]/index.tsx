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
import { ForbiddenError } from "../../../../../lib/errors.ts";
import { hasPermission } from "../../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = await getUserById(ctx.params.id, true);
    const roles = await getAllRoles();
    return page({ user, roles, error: null });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    const intent = form.get("intent")?.toString();
    const perms = ctx.state.user!.permissions;

    if (intent === "delete") {
      if (!hasPermission(perms, "user:delete")) {
        throw new ForbiddenError("user:delete");
      }
    } else {
      // toggle-active, restore, update all require user:update
      if (!hasPermission(perms, "user:update")) {
        throw new ForbiddenError("user:update");
      }
    }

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
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            user detail
          </div>
          <h1 class="text-2xl font-bold">{user.displayName}</h1>
          <p class="text-sm text-base-content/60">
            <span class="font-mono">{user.username}</span>
          </p>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          {user.isDeleted
            ? (
              <form method="POST" f-client-nav={false} style="display: inline;">
                <input type="hidden" name="intent" value="restore" />
                <button
                  type="submit"
                  class="btn btn-primary"
                  onclick="return confirm('确定要恢复该用户吗？')"
                >
                  恢复用户
                </button>
              </form>
            )
            : (
              <>
                <form
                  method="POST"
                  f-client-nav={false}
                  style="display: inline;"
                >
                  <input type="hidden" name="intent" value="toggle-active" />
                  <input
                    type="hidden"
                    name="is_active"
                    value={user.isActive ? "false" : "true"}
                  />
                  <button
                    type="submit"
                    class={`btn ${user.isActive ? "btn-error" : "btn-primary"}`}
                  >
                    {user.isActive ? "禁用账号" : "启用账号"}
                  </button>
                </form>
                <form
                  method="POST"
                  f-client-nav={false}
                  style="display: inline;"
                >
                  <input type="hidden" name="intent" value="delete" />
                  <button
                    type="submit"
                    class="btn btn-error"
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
        <div class="alert alert-error" style="margin-bottom: 1rem;">
          <span>{error}</span>
        </div>
      )}

      <div
        style={`display: grid; grid-template-columns: ${
          user.isDeleted ? "1fr" : "1fr 1fr"
        }; gap: 1.5rem;`}
      >
        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold">
            <span style="font-weight: 600; font-size: 0.9rem;">基本信息</span>
          </div>
          <div class="p-4">
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">用户名</span>
              <span class="text-sm font-medium font-mono">{user.username}</span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">邮箱</span>
              <span class="text-sm font-medium">{user.email}</span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">显示名</span>
              <span class="text-sm font-medium">{user.displayName}</span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">状态</span>
              <span class="text-sm font-medium">
                <span
                  class={`badge ${
                    user.isDeleted
                      ? "badge-error"
                      : user.isActive
                      ? "badge-success"
                      : "badge-ghost"
                  }`}
                >
                  {user.isDeleted ? "已删除" : user.isActive ? "启用" : "禁用"}
                </span>
              </span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">角色</span>
              <span class="text-sm font-medium">
                {user.roles.map((r) => (
                  <span key={r} class="badge badge-info">{r}</span>
                ))}
                {user.roles.length === 0 && "—"}
              </span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">最后登录</span>
              <span class="text-sm font-medium">
                {user.lastLoginAt
                  ? new Date(user.lastLoginAt).toLocaleString("zh-CN")
                  : "从未登录"}
              </span>
            </div>
            <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
              <span class="text-sm text-base-content/60">创建时间</span>
              <span class="text-sm font-medium">
                {new Date(user.createdAt).toLocaleString("zh-CN")}
              </span>
            </div>
          </div>
        </div>

        {!user.isDeleted && (
          <div class="card bg-base-100 border border-base-300">
            <div class="p-4 border-b border-base-300 font-semibold">
              <span style="font-weight: 600; font-size: 0.9rem;">编辑信息</span>
            </div>
            <form method="POST" f-client-nav={false}>
              <input type="hidden" name="intent" value="update" />
              <div
                class="p-4"
                style="display: flex; flex-direction: column; gap: 1rem;"
              >
                <fieldset class="fieldset">
                  <label class="label">
                    <span class="label-text">显示名</span>
                  </label>
                  <input
                    name="displayName"
                    class="input input-bordered w-full"
                    value={user.displayName}
                  />
                </fieldset>
                <fieldset class="fieldset">
                  <label class="label">
                    <span class="label-text">邮箱</span>
                  </label>
                  <input
                    name="email"
                    type="email"
                    class="input input-bordered w-full"
                    value={user.email}
                  />
                </fieldset>
                <fieldset class="fieldset">
                  <label class="label">
                    <span class="label-text">角色</span>
                  </label>
                  <select name="role" class="select select-bordered">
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
                </fieldset>
                <fieldset class="fieldset">
                  <label class="label">
                    <span class="label-text">重置密码（留空则不修改）</span>
                  </label>
                  <input
                    name="password"
                    type="password"
                    class="input input-bordered w-full"
                    placeholder="至少 8 个字符"
                    minLength={8}
                  />
                </fieldset>
                <div class="divider" />
                <div>
                  <button type="submit" class="btn btn-primary">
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
