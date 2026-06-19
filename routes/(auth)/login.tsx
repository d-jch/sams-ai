import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { queryOne } from "../../lib/db/query.ts";
import { verifyPassword } from "../../lib/auth/password.ts";
import { createSession } from "../../lib/auth/session.ts";
import {
  getClientIp,
  getSessionCookieName,
} from "../../lib/auth/middleware.ts";
import { logAudit } from "../../lib/audit.ts";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
} from "../../lib/auth/ratelimit.ts";
import { getAuthenticatedHome } from "../../lib/auth/access.ts";

const IS_PRODUCTION = Deno.env.get("DENO_ENV") === "production";
const SECURE_FLAG = IS_PRODUCTION ? "; Secure" : "";

export const handler = define.handlers({
  GET(ctx) {
    if (ctx.state.user) {
      const destination = getAuthenticatedHome(ctx.state.user.permissions);
      return destination ? ctx.redirect(destination) : ctx.redirect("/logout");
    }
    return page({ error: null });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    const identifier = form.get("identifier")?.toString().trim() ?? "";
    const password = form.get("password")?.toString() ?? "";

    if (!identifier || !password) {
      return page({ error: "请输入邮箱或用户名和密码" });
    }

    const ip = getClientIp(ctx.req);
    const rateLimit = checkLoginRateLimit(ip, identifier);
    if (!rateLimit.allowed) {
      return page({
        error: `登录尝试过于频繁，请 ${rateLimit.retryAfterSeconds} 秒后再试`,
      });
    }

    const user = await queryOne<{
      id: string;
      username: string;
      password_hash: string;
      is_active: boolean;
    }>`
      SELECT id, username, password_hash, is_active FROM users
      WHERE (
        username = ${identifier} OR lower(email) = lower(${identifier})
      ) AND deleted_at IS NULL
    `;

    if (
      !user || !user.is_active ||
      !(await verifyPassword(password, user.password_hash))
    ) {
      await logAudit({
        action: "LOGIN_FAILED",
        entityType: "user",
        entityId: identifier,
        ipAddress: ip,
        userAgent: ctx.req.headers.get("user-agent") ?? undefined,
      });
      return page({ error: "邮箱、用户名或密码错误" });
    }

    const session = await createSession(
      user.id,
      ip,
      ctx.req.headers.get("user-agent") ?? undefined,
    );

    clearLoginRateLimit(ip, identifier);

    await logAudit({
      userId: user.id,
      action: "LOGIN",
      entityType: "user",
      entityId: user.id,
      ipAddress: ip,
      userAgent: ctx.req.headers.get("user-agent") ?? undefined,
    });

    const destination = getAuthenticatedHome(session.user.permissions);
    if (!destination) {
      return page({ error: "账号尚未分配访问权限，请联系管理员" });
    }

    const response = ctx.redirect(destination, 303);
    response.headers.set(
      "Set-Cookie",
      `${getSessionCookieName()}=${session.id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${
        8 * 60 * 60
      }${SECURE_FLAG}`,
    );
    return response;
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div class="sams-auth-page">
      <Head>
        <title>登录 - SAMS</title>
      </Head>
      <div class="sams-auth-card">
        {/* Logo */}
        <div style="text-align: center; margin-bottom: 2rem;">
          <div style="display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; background: linear-gradient(135deg, #38bdf8, #4ade80); margin-bottom: 0.75rem;">
            <span style="font-family: 'JetBrains Mono', monospace; font-size: 1.25rem; font-weight: 700; color: #020817;">
              S
            </span>
          </div>
          <h1 style="font-size: 1.5rem; font-weight: 700; color: var(--text); margin: 0; letter-spacing: -0.02em;">
            SAMS
          </h1>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; color: var(--muted); margin-top: 0.25rem; letter-spacing: 0.06em;">
            测序实验室管理系统
          </p>
        </div>

        {/* Error */}
        {data.error && (
          <div
            class="sams-alert sams-alert-error"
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
              style="flex-shrink: 0; margin-top: 1px;"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            <span>{data.error}</span>
          </div>
        )}

        {/* Form */}
        <form method="POST">
          <div class="sams-field">
            <label for="identifier" class="sams-label">邮箱或用户名</label>
            <input
              type="text"
              id="identifier"
              name="identifier"
              required
              class="sams-input"
              placeholder="请输入邮箱或用户名"
            />
          </div>
          <div class="sams-field">
            <label for="password" class="sams-label">密码</label>
            <input
              type="password"
              id="password"
              name="password"
              required
              class="sams-input"
              placeholder="请输入密码"
            />
          </div>
          <button
            type="submit"
            class="sams-btn sams-btn-primary"
            style="width: 100%; margin-top: 0.5rem; padding: 0.625rem;"
          >
            登录
          </button>
        </form>

        <p style="text-align: center; margin-top: 1rem; font-size: 0.82rem; color: var(--muted);">
          还没有账户？{" "}
          <a
            href="/register"
            style="color: var(--accent); text-decoration: none; font-weight: 500;"
          >
            立即注册
          </a>
        </p>

        {/* Footer */}
        <div style="text-align: center; margin-top: 1.5rem;">
          <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.65rem; color: var(--muted);">
            SAMS v1.0 · Sequencing Lab Management
          </span>
        </div>
      </div>
    </div>
  );
});
