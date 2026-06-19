import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { queryOne } from "../../lib/db/query.ts";
import { hashPassword } from "../../lib/auth/password.ts";
import { logAudit } from "../../lib/audit.ts";
import { withTransaction } from "../../lib/db/transaction.ts";
import RegistrationForm, {
  type RegistrationFormValues,
} from "../../islands/RegistrationForm.tsx";

const EMPTY_FORM_VALUES: RegistrationFormValues = {
  email: "",
  displayName: "",
  companyName: "",
  contactPhone: "",
};

async function generateCustomerCode(): Promise<string> {
  const row = await queryOne<{ code: string }>`
    SELECT 'C' || TO_CHAR(now(), 'YYYY') || LPAD(nextval('customer_code_seq')::text, 6, '0') as code
  `;
  return row!.code;
}

export const handler = define.handlers({
  GET(ctx) {
    if (ctx.state.user) {
      return ctx.redirect("/portal");
    }
    return page({ error: null, values: EMPTY_FORM_VALUES });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();

    const email = form.get("email")?.toString().trim().toLowerCase() ?? "";
    const password = form.get("password")?.toString() ?? "";
    const passwordConfirm = form.get("passwordConfirm")?.toString() ?? "";
    const displayName = form.get("displayName")?.toString().trim() ?? "";
    const companyName = form.get("companyName")?.toString().trim() ?? "";
    const contactPhone = form.get("contactPhone")?.toString().trim() ?? "";
    const values = { email, displayName, companyName, contactPhone };

    if (
      !email || !password || !passwordConfirm || !displayName || !companyName ||
      !contactPhone
    ) {
      return page({ error: "请填写所有必填项", values });
    }
    if (password.length < 8) {
      return page({ error: "密码至少8位", values });
    }
    if (password !== passwordConfirm) {
      return page({ error: "两次密码不一致", values });
    }

    const existing = await queryOne<{ id: string }>`
      SELECT id FROM users WHERE lower(email) = ${email}
    `;
    if (existing) {
      return page({ error: "邮箱已被注册", values });
    }

    const customerRole = await queryOne<{ id: string }>`
      SELECT id FROM roles WHERE name = 'customer'
    `;
    if (!customerRole) {
      return page({ error: "注册服务暂不可用，请联系管理员", values });
    }

    const passwordHash = await hashPassword(password);
    const username = `customer_${crypto.randomUUID().replaceAll("-", "")}`;
    const code = await generateCustomerCode();

    const userId = await withTransaction(async (client) => {
      const userResult = await client.queryObject<{ id: string }>({
        text: `
          INSERT INTO users (
            username, email, password_hash, display_name, is_active
          )
          VALUES ($1, $2, $3, $4, true)
          RETURNING id
        `,
        args: [username, email, passwordHash, displayName],
      });
      const user = userResult.rows[0];
      if (!user) throw new Error("Failed to create customer user");

      await client.queryObject({
        text: `
          INSERT INTO user_roles (user_id, role_id)
          VALUES ($1, $2)
        `,
        args: [user.id, customerRole.id],
      });

      await client.queryObject({
        text: `
          INSERT INTO customers (
            customer_code, name, contact_name, contact_email, contact_phone,
            type, user_id, created_by
          )
          VALUES ($1, $2, $3, $4, $5, 'standard', $6, $6)
        `,
        args: [
          code,
          companyName,
          displayName,
          email,
          contactPhone,
          user.id,
        ],
      });

      return user.id;
    }).catch(() => null);

    if (!userId) {
      return page({ error: "注册失败，请重试", values });
    }

    await logAudit({
      userId,
      action: "USER_REGISTERED",
      entityType: "user",
      entityId: userId,
      changes: { email, companyName },
    });

    return ctx.redirect("/login", 303);
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div class="sams-auth-page">
      <Head>
        <title>客户注册 - SAMS</title>
      </Head>
      <div class="sams-auth-card">
        {/* Logo */}
        <div style="text-align: center; margin-bottom: 1.75rem;">
          <div style="display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; background: linear-gradient(135deg, #38bdf8, #4ade80); margin-bottom: 0.75rem;">
            <span style="font-family: 'JetBrains Mono', monospace; font-size: 1.25rem; font-weight: 700; color: #020817;">
              S
            </span>
          </div>
          <h1 style="font-size: 1.4rem; font-weight: 700; color: var(--text); margin: 0; letter-spacing: -0.02em;">
            客户注册
          </h1>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 0.65rem; color: var(--muted); margin-top: 0.25rem; letter-spacing: 0.06em;">
            SAMS · 创建账号并完善信息
          </p>
        </div>

        {/* Progress bar (visual only) */}
        <div style="display: flex; align-items: center; gap: 0; margin-bottom: 1.75rem;">
          <div style="flex: 1; height: 3px; border-radius: 2px 0 0 2px; background: linear-gradient(90deg, #38bdf8, #4ade80);" />
          <div style="flex: 1; height: 3px; border-radius: 0 2px 2px 0; background: linear-gradient(90deg, #38bdf8, #4ade80);" />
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
              style="flex-shrink: 0;"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            <span>{data.error}</span>
          </div>
        )}

        <RegistrationForm values={data.values} />

        <div style="text-align: center; margin-top: 1.25rem;">
          <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; color: var(--muted);">
            已有账号？{" "}
          </span>
          <a
            href="/login"
            style="font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; color: var(--accent);"
          >
            登录
          </a>
        </div>
      </div>
    </div>
  );
});
