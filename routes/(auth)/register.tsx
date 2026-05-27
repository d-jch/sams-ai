import { page } from "fresh";
import { define } from "../../utils.ts";
import { execute, queryOne } from "../../lib/db/query.ts";
import { hashPassword } from "../../lib/auth/password.ts";
import { createSession } from "../../lib/auth/session.ts";
import { getSessionCookieName } from "../../lib/auth/middleware.ts";

function generateCustomerCode(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(Math.random() * 900000) + 100000;
  return `C${year}${rand}`;
}

export const handler = define.handlers({
  GET(ctx) {
    if (ctx.state.user) {
      return ctx.redirect("/portal");
    }
    return page({ error: null, step: "account" });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    const step = form.get("step")?.toString() ?? "account";

    if (step === "account") {
      const username = form.get("username")?.toString().trim() ?? "";
      const email = form.get("email")?.toString().trim() ?? "";
      const password = form.get("password")?.toString() ?? "";
      const passwordConfirm = form.get("passwordConfirm")?.toString() ?? "";

      if (!username || !email || !password) {
        return page({ error: "请填写所有必填项", step: "account" });
      }
      if (!/^[a-zA-Z0-9_]{3,32}$/.test(username)) {
        return page({ error: "用户名只能包含字母、数字、下划线，长度3-32位", step: "account" });
      }
      if (password.length < 8) {
        return page({ error: "密码至少8位", step: "account" });
      }
      if (password !== passwordConfirm) {
        return page({ error: "两次密码不一致", step: "account" });
      }

      const existing = await queryOne<{ id: string }>`
        SELECT id FROM users WHERE username = ${username} OR email = ${email}
      `;
      if (existing) {
        return page({ error: "用户名或邮箱已被注册", step: "account" });
      }

      return page({
        error: null,
        step: "profile",
        username,
        email,
        password,
      });
    }

    // step === "profile"
    const username = form.get("username")?.toString() ?? "";
    const email = form.get("email")?.toString() ?? "";
    const password = form.get("password")?.toString() ?? "";
    const displayName = form.get("displayName")?.toString().trim() ?? "";
    const companyName = form.get("companyName")?.toString().trim() ?? "";
    const contactPhone = form.get("contactPhone")?.toString().trim() || null;

    if (!displayName || !companyName) {
      return page({ error: "请填写姓名和单位名称", step: "profile", username, email, password });
    }

    const passwordHash = await hashPassword(password);

    // Create user
    const user = await queryOne<{ id: string }>`
      INSERT INTO users (username, email, password_hash, display_name, is_active)
      VALUES (${username}, ${email}, ${passwordHash}, ${displayName}, true)
      RETURNING id
    `;
    if (!user) {
      return page({ error: "注册失败，请重试", step: "profile", username, email, password });
    }

    // Assign customer role
    await execute`
      INSERT INTO user_roles (user_id, role_id)
      SELECT ${user.id}, r.id FROM roles r WHERE r.name = 'customer'
    `;

    // Create linked customer record
    let code = generateCustomerCode();
    // Ensure uniqueness (retry once on collision)
    const existing = await queryOne<{ id: string }>`SELECT id FROM customers WHERE customer_code = ${code}`;
    if (existing) code = generateCustomerCode() + "X";

    await execute`
      INSERT INTO customers (customer_code, name, contact_name, contact_email, contact_phone, type, user_id, created_by)
      VALUES (${code}, ${companyName}, ${displayName}, ${email}, ${contactPhone}, 'standard', ${user.id}, ${user.id})
    `;

    // Auto-login
    const session = await createSession(
      user.id,
      ctx.req.headers.get("x-forwarded-for") ?? undefined,
      ctx.req.headers.get("user-agent") ?? undefined,
    );

    const response = ctx.redirect("/portal");
    response.headers.set(
      "Set-Cookie",
      `${getSessionCookieName()}=${session.id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${8 * 60 * 60}`,
    );
    return response;
  },
});

export default define.page<typeof handler>(({ data }) => {
  const isProfile = (data as { step?: string }).step === "profile";
  const d = data as { error: string | null; step: string; username?: string; email?: string; password?: string };

  return (
    <div class="sams-auth-page">
      <div class="sams-auth-card">
        {/* Logo */}
        <div style="text-align: center; margin-bottom: 1.75rem;">
          <div style="display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; background: linear-gradient(135deg, #38bdf8, #4ade80); margin-bottom: 0.75rem;">
            <span style="font-family: 'JetBrains Mono', monospace; font-size: 1.25rem; font-weight: 700; color: #020817;">S</span>
          </div>
          <h1 style="font-size: 1.4rem; font-weight: 700; color: var(--text); margin: 0; letter-spacing: -0.02em;">
            客户注册
          </h1>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 0.65rem; color: var(--muted); margin-top: 0.25rem; letter-spacing: 0.06em;">
            SAMS · {isProfile ? "步骤 2/2 — 完善信息" : "步骤 1/2 — 创建账号"}
          </p>
        </div>

        {/* Step indicator */}
        <div style="display: flex; align-items: center; gap: 0; margin-bottom: 1.75rem;">
          <div style={`flex: 1; height: 3px; border-radius: 2px 0 0 2px; background: linear-gradient(90deg, #38bdf8, #4ade80);`} />
          <div style={`flex: 1; height: 3px; border-radius: 0 2px 2px 0; background: ${isProfile ? "linear-gradient(90deg, #38bdf8, #4ade80)" : "var(--border)"};`} />
        </div>

        {/* Error */}
        {d.error && (
          <div class="sams-alert sams-alert-error" style="margin-bottom: 1.25rem;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0;">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            <span>{d.error}</span>
          </div>
        )}

        {isProfile ? (
          /* Step 2: Profile */
          <form method="POST">
            <input type="hidden" name="step" value="profile" />
            <input type="hidden" name="username" value={d.username} />
            <input type="hidden" name="email" value={d.email} />
            <input type="hidden" name="password" value={d.password} />

            <div class="sams-field">
              <label class="sams-label">您的姓名 *</label>
              <input name="displayName" required class="sams-input" placeholder="真实姓名" />
            </div>
            <div class="sams-field">
              <label class="sams-label">所在单位 / 公司 *</label>
              <input name="companyName" required class="sams-input" placeholder="单位或公司全称" />
            </div>
            <div class="sams-field">
              <label class="sams-label">联系电话</label>
              <input name="contactPhone" type="tel" class="sams-input" placeholder="选填" />
            </div>
            <button type="submit" class="sams-btn sams-btn-primary" style="width: 100%; margin-top: 0.5rem; padding: 0.625rem;">
              完成注册
            </button>
          </form>
        ) : (
          /* Step 1: Account */
          <form method="POST">
            <input type="hidden" name="step" value="account" />
            <div class="sams-field">
              <label class="sams-label">用户名 *</label>
              <input name="username" required class="sams-input" placeholder="字母、数字、下划线，3-32位" pattern="[a-zA-Z0-9_]{3,32}" />
            </div>
            <div class="sams-field">
              <label class="sams-label">邮箱 *</label>
              <input name="email" type="email" required class="sams-input" placeholder="用于接收通知" />
            </div>
            <div class="sams-field">
              <label class="sams-label">密码 *</label>
              <input name="password" type="password" required minLength={8} class="sams-input" placeholder="至少8位" />
            </div>
            <div class="sams-field">
              <label class="sams-label">确认密码 *</label>
              <input name="passwordConfirm" type="password" required class="sams-input" placeholder="再次输入密码" />
            </div>
            <button type="submit" class="sams-btn sams-btn-primary" style="width: 100%; margin-top: 0.5rem; padding: 0.625rem;">
              下一步
            </button>
          </form>
        )}

        <div style="text-align: center; margin-top: 1.25rem;">
          <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; color: var(--muted);">
            已有账号？{" "}
          </span>
          <a href="/login" style="font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; color: var(--accent);">登录</a>
        </div>
      </div>
    </div>
  );
});
