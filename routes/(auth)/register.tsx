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
import ThemeToggle from "../../islands/ThemeToggle.tsx";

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
    <div class="flex items-center justify-center min-h-screen bg-base-200">
      <Head>
        <title>客户注册 - SAMS</title>
      </Head>
      <div class="card bg-base-100 border border-base-300 shadow-md w-full max-w-sm p-6 relative">
        {/* Theme toggle */}
        <div class="absolute top-3 right-3">
          <ThemeToggle />
        </div>
        {/* Logo */}
        <div class="text-center mb-7">
          <div class="logo-mark mx-auto mb-3 text-xl">
            S
          </div>
          <h1 class="text-2xl font-bold tracking-tight">客户注册</h1>
          <p class="font-mono text-xs text-base-content/50 mt-1 tracking-widest">
            SAMS · 创建账号并完善信息
          </p>
        </div>

        {/* Progress bar (visual only) */}
        <div class="flex h-1 mb-7 rounded-full overflow-hidden">
          <div class="flex-1 bg-gradient-to-r from-primary to-secondary" />
          <div class="flex-1 bg-gradient-to-r from-primary to-secondary" />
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

        <RegistrationForm values={data.values} />

        <p class="text-center mt-5 font-mono text-xs text-base-content/60">
          已有账号？{" "}
          <a href="/login" class="link link-primary">
            登录
          </a>
        </p>
      </div>
    </div>
  );
});
