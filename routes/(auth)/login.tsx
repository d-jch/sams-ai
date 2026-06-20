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
import ThemeToggle from "../../islands/ThemeToggle.tsx";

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
    <div class="flex items-center justify-center min-h-screen bg-base-200">
      <Head>
        <title>登录 - SAMS</title>
      </Head>
      <div class="card bg-base-100 border border-base-300 shadow-md w-full max-w-sm p-6 relative">
        {/* Theme toggle */}
        <div class="absolute top-3 right-3">
          <ThemeToggle />
        </div>
        {/* Logo */}
        <div class="text-center mb-8">
          <div class="logo-mark mx-auto mb-3 text-xl">
            S
          </div>
          <h1 class="text-2xl font-bold tracking-tight">SAMS</h1>
          <p class="font-mono text-xs text-base-content/50 mt-1 tracking-widest">
            测序实验室管理系统
          </p>
        </div>

        {/* Error */}
        {data.error && (
          <div class="alert alert-error mb-5">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            <span>{data.error}</span>
          </div>
        )}

        {/* Form */}
        <form method="POST" f-client-nav={false}>
          <fieldset class="fieldset mb-4">
            <legend class="fieldset-legend">邮箱或用户名</legend>
            <input
              type="text"
              id="identifier"
              name="identifier"
              required
              class="input w-full"
              placeholder="请输入邮箱或用户名"
            />
          </fieldset>
          <fieldset class="fieldset mb-2">
            <legend class="fieldset-legend">密码</legend>
            <input
              type="password"
              id="password"
              name="password"
              required
              class="input w-full"
              placeholder="请输入密码"
            />
          </fieldset>
          <button type="submit" class="btn btn-primary w-full mt-2">
            登录
          </button>
        </form>

        <p class="text-center mt-4 text-sm text-base-content/60">
          还没有账户？{" "}
          <a href="/register" class="link link-primary font-medium">
            立即注册
          </a>
        </p>

        {/* Footer */}
        <p class="text-center mt-6 font-mono text-xs text-base-content/40">
          SAMS v1.0 · Sequencing Lab Management
        </p>
      </div>
    </div>
  );
});
