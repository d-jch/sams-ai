import { page } from "fresh";
import { define } from "../../../../utils.ts";
import { listUsers, restoreUser } from "../../../../lib/domain/user.ts";
import { Pagination } from "../../../../components/Pagination.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const url = ctx.url;
    const p = parseInt(url.searchParams.get("page") ?? "1");
    const q = url.searchParams.get("q") ?? "";
    const showDeleted = url.searchParams.get("show_deleted") === "1";

    const result = await listUsers({
      page: p,
      limit: 20,
      q: q || undefined,
      showDeleted,
    });

    return page({ ...result, q, showDeleted });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    const intent = form.get("intent")?.toString();

    if (intent === "restore") {
      const id = form.get("id")?.toString();
      if (id) {
        await restoreUser(id, ctx.state.user!.id);
      }
    }

    return ctx.redirect(ctx.url.pathname + ctx.url.search, 303);
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            user management
          </div>
          <h1 class="text-2xl font-bold gradient-title">用户管理</h1>
          <p class="text-sm text-base-content/60">管理系统账号与角色权限</p>
        </div>
        <a href="/admin/users/new" class="btn btn-primary">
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
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          新建用户
        </a>
      </div>

      <div
        class="card bg-base-100 border border-base-300"
        style="margin-bottom: 1rem;"
      >
        <div class="p-4" style="padding: 1rem 1.5rem;">
          <form
            method="GET"
            style="display: flex; gap: 0.75rem; align-items: center;"
          >
            <div style="flex: 1; position: relative;">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                style="position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none;"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                name="q"
                value={data.q}
                placeholder="搜索用户名 / 邮箱 / 显示名..."
                class="input input-bordered w-full"
                style="padding-left: 2.25rem;"
              />
            </div>
            <label style="display: flex; align-items: center; gap: 0.375rem; cursor: pointer; font-size: 0.82rem; color: var(--muted); white-space: nowrap;">
              <input
                type="checkbox"
                name="show_deleted"
                value="1"
                checked={data.showDeleted}
                style="cursor: pointer;"
              />
              已删除
            </label>
            <button type="submit" class="btn btn-secondary">
              搜索
            </button>
          </form>
        </div>
      </div>

      <div class="card bg-base-100 border border-base-300">
        <table class="table table-zebra">
          <thead>
            <tr>
              <th>用户名</th>
              <th>显示名</th>
              <th>邮箱</th>
              <th>角色</th>
              <th>状态</th>
              <th>最后登录</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((u) => (
              <tr key={u.id}>
                <td>
                  <a
                    href={`/admin/users/${u.id}`}
                    class="link link-primary"
                    style="font-weight: 500; font-family: 'JetBrains Mono', monospace; font-size: 0.82rem;"
                  >
                    {u.username}
                  </a>
                </td>
                <td style="font-weight: 500;">{u.displayName}</td>
                <td style="font-size: 0.82rem; color: var(--muted);">
                  {u.email}
                </td>
                <td>
                  {u.roles.map((r) => (
                    <span
                      key={r}
                      class="badge badge-info"
                      style="margin-right: 0.25rem;"
                    >
                      {r}
                    </span>
                  ))}
                  {u.roles.length === 0 && (
                    <span style="color: var(--muted);">—</span>
                  )}
                </td>
                <td>
                  <span
                    class={`badge ${
                      u.isDeleted
                        ? "badge-error"
                        : u.isActive
                        ? "badge-success"
                        : "badge-ghost"
                    }`}
                  >
                    {u.isDeleted ? "已删除" : u.isActive ? "启用" : "禁用"}
                  </span>
                </td>
                <td style="font-size: 0.78rem; color: var(--muted);">
                  {u.lastLoginAt
                    ? new Date(u.lastLoginAt).toLocaleString("zh-CN", {
                      month: "2-digit",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                    : "从未登录"}
                </td>
                <td>
                  {u.isDeleted
                    ? (
                      <form
                        method="POST"
                        f-client-nav={false}
                        style="display: inline;"
                      >
                        <input type="hidden" name="intent" value="restore" />
                        <input type="hidden" name="id" value={u.id} />
                        <button
                          type="submit"
                          class="btn btn-primary"
                          style="padding: 0.25rem 0.625rem; font-size: 0.78rem;"
                          onclick="return confirm('确定要恢复该用户吗？')"
                        >
                          恢复
                        </button>
                      </form>
                    )
                    : (
                      <a
                        href={`/admin/users/${u.id}`}
                        class="btn btn-ghost"
                        style="padding: 0.25rem 0.625rem; font-size: 0.78rem;"
                      >
                        详情
                      </a>
                    )}
                </td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr>
                <td colSpan={7}>
                  <div class="flex flex-col items-center gap-2 py-8 text-base-content/40">
                    <span>暂无用户数据</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        baseUrl="/admin/users"
      />
    </div>
  );
});
