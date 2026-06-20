# SAMS 测试模式参考

SAMS 代码库的项目专用测试指南。涵盖 Deno 单元测试、集成测试和 Playwright E2E 测试。

## 命令

```bash
deno test -A                                 # 所有测试（单元 + 集成）
deno test -A tests/unit/                     # 仅单元测试（无需数据库）
deno test -A tests/integration/              # 集成测试（需要数据库）
deno test -A tests/unit/auth-access.test.ts  # 单个文件
deno task e2e                                # Playwright E2E 测试
deno task e2e:install                        # 安装 Chromium for Playwright
```

`-A` 标志授予所有权限（网络、读、写、环境变量）。这是必需的，因为测试导入的模块会访问数据库和文件系统。

---

## 1. 单元测试 (`tests/unit/`)

单元测试无需数据库即可运行。它们测试纯函数、权限逻辑、验证和安全常量。

### 模式：自定义断言辅助函数

SAMS 单元测试在每个文件顶部定义轻量级断言辅助函数，而非从 `@std/assert` 导入：

```typescript
function assert(ok: boolean, msg: string) {
  if (!ok) throw new Error(`Assertion failed: ${msg}`);
}

function assertEquals<T>(actual: T, expected: T) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

function assertThrows(fn: () => void, msg: string) {
  try {
    fn();
    throw new Error(`Expected throw but did not: ${msg}`);
  } catch {
    // expected
  }
}
```

部分测试直接使用 `@std/assert`：

```typescript
import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { assertStringIncludes } from "https://deno.land/std@0.224.0/assert/assert_string_includes.ts";
```

两种模式并存。新测试可使用任一风格。

### 模式：测试 RBAC 权限

```typescript
import { hasPermission, requirePermission } from "../../lib/auth/rbac.ts";

Deno.test("user:create is granted by exact permission", () => {
  assert(
    hasPermission(["user:create"], "user:create"),
    "exact match should grant",
  );
});

Deno.test("user:create is granted by wildcard", () => {
  assert(hasPermission(["*"], "user:create"), "global wildcard should grant");
  assert(
    hasPermission(["user:*"], "user:create"),
    "resource wildcard should grant",
  );
});

Deno.test("requirePermission throws Response(403) when permission missing", () => {
  assertThrows(
    () => requirePermission(["user:read"], "user:create"),
    "should throw for missing permission",
  );
});
```

关键细节：`requirePermission` 抛出原始 `Response` 对象（而非 `AppError`）。测试使用通用 try/catch 捕获。

### 模式：测试认证访问路由

```typescript
import {
  canAccessDashboardPath,
  getAuthenticatedHome,
} from "../../lib/auth/access.ts";

Deno.test("customer permissions always route to the customer portal", () => {
  assertEquals(
    getAuthenticatedHome(["portal:read", "sample:own", "order:own"]),
    "/portal",
  );
});

Deno.test("dashboard routes require their matching read permission", () => {
  assertEquals(canAccessDashboardPath(["customer:read"], "/customers"), true);
  assertEquals(canAccessDashboardPath(["sample:read"], "/customers"), false);
  assertEquals(canAccessDashboardPath(["*"], "/customers"), true);
});
```

### 模式：测试验证 / 领域逻辑

```typescript
import {
  blankSangerReaction,
  filterActiveSangerReactions,
} from "../../lib/sanger_reactions.ts";

Deno.test("blank Sanger rows with only default select values are ignored", () => {
  assertEquals(filterActiveSangerReactions([blankSangerReaction()]), []);
});

Deno.test("draft rows with non-required fields are preserved", () => {
  const reaction = blankSangerReaction();
  reaction.vectorName = "PMD19-T";
  assertEquals(filterActiveSangerReactions([reaction]), [reaction]);
});
```

### 模式：测试错误类

```typescript
import { ValidationError } from "../../lib/errors.ts";

Deno.test("ValidationError has code VALIDATION_ERROR and status 400", () => {
  const err = new ValidationError("文件大小超出限制：最大 50 MB，当前 75 MB");
  assert(err.code === "VALIDATION_ERROR", `code: ${err.code}`);
  assert(err.status === 400, `status: ${err.status}`);
});

Deno.test("ValidationError carries optional details", () => {
  const err = new ValidationError("bad input", { field: "email" });
  assert(err.details?.field === "email", "details should be preserved");
});
```

### 模式：测试安全常量

```typescript
import {
  csrfOriginsForEnv,
  freshCspDirectives,
} from "../../lib/http/security.ts";

Deno.test("csrfOriginsForEnv uses local Fresh development origins", () => {
  assertEquals(csrfOriginsForEnv(undefined, "development"), [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:8000",
  ]);
});

Deno.test("csrfOriginsForEnv rejects production without configured origins", () => {
  try {
    csrfOriginsForEnv("", "production");
  } catch (err) {
    if (
      err instanceof Error &&
      err.message === "CSRF_ORIGINS must be set in production"
    ) {
      return;
    }
    throw err;
  }
  throw new Error("Expected production CSRF origin validation to throw");
});
```

### 模式：测试中间件行为（不使用 Fresh 测试工具）

直接测试中间件需要模拟 Fresh 的 `define.middleware` 上下文，这在单元测试中不切实际。取而代之的是测试中间件使用的**条件**：

```typescript
Deno.test("E8 — /api/v1/health path matches the bypass condition", () => {
  const pathname = "/api/v1/health";
  assertEquals(pathname === "/api/v1/health", true);
});

Deno.test("A2 — expired-session cookie includes SameSite=Strict", () => {
  const SESSION_COOKIE = "sams_session";
  const cookie =
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
  assertStringIncludes(cookie, "SameSite=Strict");
  assertStringIncludes(cookie, "HttpOnly");
});
```

### 模式：测试分页

```typescript
import { paginateParams } from "../../lib/pagination.ts";

Deno.test("paginateParams falls back to safe defaults for invalid input", () => {
  assertEquals(paginateParams("abc", "xyz"), {
    page: 1,
    limit: 20,
    offset: 0,
  });
});

Deno.test("paginateParams clamps negative and oversized values", () => {
  assertEquals(paginateParams("-10", "500"), {
    page: 1,
    limit: 100,
    offset: 0,
  });
});
```

---

## 2. 集成测试 (`tests/integration/`)

集成测试需要运行中的 PostgreSQL 实例。它们自行创建和清理数据。

### 模式：测试数据生命周期

每个集成测试使用唯一标识符（通过 `crypto.randomUUID()`）创建自己的测试数据，并在 `finally` 块中清理：

```typescript
Deno.test("portal order submit/revoke respects physical sample receipt boundary", async () => {
  const suffix = crypto.randomUUID();
  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`flow_${suffix}`}, ${`flow_${suffix}@test.example.com`}, 'x', 'Portal Flow')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`C-${suffix.slice(0, 8)}`}, 'Portal Flow Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;

  // ... 测试逻辑 ...

  finally {
    // 按依赖反序清理
    await query`DELETE FROM audit_log WHERE entity_id IN (
      SELECT id::text FROM samples WHERE order_id = ${order.id}
      UNION ALL SELECT ${order.id}
    )`;
    await query`DELETE FROM samples WHERE order_id = ${order.id}`;
    await query`DELETE FROM order_items WHERE order_id = ${order.id}`;
    await query`DELETE FROM orders WHERE id = ${order.id}`;
    await query`DELETE FROM customers WHERE id = ${customer.id}`;
    await query`DELETE FROM users WHERE id = ${user.id}`;
  }
});
```

### 模式：查询状态进行断言

集成测试直接查询数据库以验证状态转换：

```typescript
async function orderState(orderId: string) {
  return await queryOne<{
    order_status: string;
    order_date: string | null;
    sample_statuses: string[];
    audit_count: string;
  }>`
    SELECT
      o.status AS order_status,
      o.order_date::text AS order_date,
      ARRAY_AGG(DISTINCT s.status ORDER BY s.status) AS sample_statuses,
      (SELECT COUNT(*)::text FROM audit_log al
       WHERE (al.entity_type = 'order' AND al.entity_id = o.id::text)
         OR (al.entity_type = 'sample' AND al.entity_id IN (
           SELECT id::text FROM samples WHERE order_id = o.id
         ))
      ) AS audit_count
    FROM orders o
    JOIN samples s ON s.order_id = o.id
    WHERE o.id = ${orderId}
    GROUP BY o.id
  `;
}
```

### 模式：测试错误情况

```typescript
async function assertRejects(fn: () => Promise<unknown>, message: string) {
  try {
    await fn();
  } catch {
    return;
  }
  throw new Error(message);
}

await assertRejects(
  () => revokePortalOrder(order.id, customer.id, user.id),
  "revoke should fail after sample receipt",
);
```

### 关键规则

- 始终使用 `crypto.randomUUID()` 生成唯一测试数据
- 始终在 `finally` 块中清理（按依赖反序）
- 所有数据库访问使用标签模板查询
- 从 `lib/domain/` 导入领域函数作为被测代码
- 从 `lib/db/query.ts` 导入 `query`/`queryOne` 用于测试断言

---

## 3. Playwright E2E 测试 (`tests/e2e/`)

### 配置

Playwright 配置（`playwright.config.ts`）：
- 测试目录：`./tests/e2e`
- 基础 URL：`http://localhost:5173`（Vite 开发服务器）
- 仅 Chromium（`Desktop Chrome`）
- `webServer.command`：`deno task dev`（自动启动开发服务器）
- 重试：CI 中 2 次，本地 0 次
- Workers：CI 中 1 个，本地 2 个
- 首次重试时录制 trace，失败时截图，失败时录制视频

### 测试凭据

```
Admin:  admin / 12345678
```

环境变量：`TEST_ADMIN_USER`, `TEST_ADMIN_PASS`。

### 页面对象模式

页面对象位于 `tests/pages/`。每个封装了选择器和操作：

```typescript
// tests/pages/LoginPage.ts
import { Locator, Page } from "@playwright/test";

export class LoginPage {
  readonly page: Page;
  readonly identifierInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly errorAlert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.identifierInput = page.locator('input[name="identifier"]');
    this.passwordInput = page.locator('input[name="password"]');
    this.submitButton = page.locator('button[type="submit"]');
    this.errorAlert = page.locator(".alert.alert-error");
  }

  async goto() {
    await this.page.goto("/login");
    await this.page.waitForLoadState("networkidle");
  }

  async login(identifier: string, password: string) {
    await this.identifierInput.fill(identifier);
    await this.passwordInput.fill(password);
    await Promise.all([
      this.page.waitForURL("**/*", { waitUntil: "load" }),
      this.submitButton.click(),
    ]);
  }
}
```

```typescript
// tests/pages/RegisterPage.ts
export class RegisterPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly passwordConfirmInput: Locator;
  readonly displayNameInput: Locator;
  readonly companyNameInput: Locator;
  readonly contactPhoneInput: Locator;
  readonly passwordMatchMessage: Locator; // getByTestId("password-match-message")
  readonly submitButton: Locator;
  readonly errorAlert: Locator;

  // ... constructor, goto(), register() 方法
}
```

### 模式：认证流程测试

```typescript
import { expect, test } from "@playwright/test";
import { LoginPage } from "../../pages/LoginPage.ts";

test.describe("Login", () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test("shows login form", async () => {
    await expect(loginPage.identifierInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.submitButton).toBeVisible();
  });

  test("successful login redirects staff to /samples", async ({ page }) => {
    await loginPage.login(
      process.env.TEST_ADMIN_USER ?? "admin",
      process.env.TEST_ADMIN_PASS ?? "12345678",
    );
    await page.waitForURL(/\/(samples|portal)/);
    await expect(page).not.toHaveURL(/\/login/);
  });

  test("rate limit shows retry message after 10 failures", async () => {
    for (let i = 0; i < 10; i++) {
      await loginPage.goto();
      await loginPage.login("ratelimit_test", "wrongpass");
    }
    await loginPage.goto();
    await loginPage.login("ratelimit_test", "wrongpass");
    await expect(loginPage.errorAlert).toContainText("登录尝试过于频繁");
  });
});
```

### 模式：Portal 工作流 E2E

```typescript
test("customer can manage draft and submitted Sanger orders", async ({ page }) => {
  // 注册新客户账号
  const email = `portal_${Date.now()}@test.example.com`;
  const registerPage = new RegisterPage(page);
  await registerPage.goto();
  await registerPage.register(email, "Secure123!");

  // 登录
  const loginPage = new LoginPage(page);
  await loginPage.login(email, "password");
  await page.waitForURL(/\/portal/);

  // 导航到订单创建
  await page.goto("/portal/my-orders/new");
  await page.waitForLoadState("networkidle");

  // 使用 name 选择器填写表单字段
  await page.locator('input[name="reaction_sample_name_0"]').fill("SAMPLE-1");
  await page.locator('select[name="reaction_template_type_0"]').selectOption("菌样");
  await page.locator('select[name="reaction_primer_type_0"]').selectOption("通用");
  await page.locator('input[name="reaction_primer_name_0"]').fill("M13-47");

  // 保存草稿
  await page.getByRole("button", { name: "保存草稿" }).click();
  await expect(page.getByText("草稿已保存")).toBeVisible();

  // 提交订单
  await page.getByRole("button", { name: /提交订单/ }).click();
  await expect(page.getByRole("button", { name: /撤销订单/ })).toBeVisible();
});
```

### 模式：文件下载测试

```typescript
const downloadPromise = page.waitForEvent("download");
await page.getByRole("link", { name: "下载模板" }).click();
const download = await downloadPromise;
expect(download.suggestedFilename()).toBe("sanger-order-template.xlsx");
const templatePath = await download.path();
expect(templatePath).toBeTruthy();
```

### 模式：文件上传测试

```typescript
await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles(templatePath!);
await expect(page.locator('input[name="reaction_sample_name_0"]')).toHaveValue("SAMPLE-1");
```

### 模式：双击防护测试

```typescript
test("double clicking save draft does not create duplicate drafts", async ({ page }) => {
  // ... 设置 ...

  // 模拟慢速网络
  await page.route("**/portal/my-orders/new", async (route) => {
    if (route.request().method() === "POST") {
      await page.waitForTimeout(300);
    }
    await route.continue();
  });

  await page.getByRole("button", { name: "保存草稿" }).dblclick();
  await expect(page.getByText("草稿已保存")).toBeVisible();

  // 验证只创建了一个订单
  await page.goto("/portal/my-orders");
  await expect(page.getByRole("link", { name: /^ORD-/ })).toHaveCount(1);
});
```

### 模式：重定向防护测试

```typescript
test("accessing protected route after logout redirects to login", async ({ page }) => {
  await page.goto("/logout");
  await page.waitForURL(/\/login/);
  await page.goto("/samples");
  await expect(page).toHaveURL(/\/login/);
});
```

### 模式：中文 UI 文本断言

UI 使用中文文本。断言中始终使用中文字符串：

```typescript
await expect(loginPage.errorAlert).toContainText("邮箱、用户名或密码错误");
await expect(page.getByText("草稿已保存")).toBeVisible();
await expect(page.getByRole("heading", { name: "提交订单" })).toBeVisible();
```

### 模式：下拉选项测试

```typescript
await page.locator('select[name="reaction_template_type_0"]').selectOption("菌样");
await page.locator('select[name="reaction_sequencing_requirement_0"]').selectOption("双向");
await page.locator('select[name="reaction_primer_type_0"]').selectOption("通用");
```

### 模式：有效性测试

```typescript
await page.locator('input[name="reaction_sample_name_0"]').fill("BAD NAME!");
const sampleNameIsValid = await page
  .locator('input[name="reaction_sample_name_0"]')
  .evaluate((input) => (input as HTMLInputElement).validity.valid);
expect(sampleNameIsValid).toBe(false);
```

---

## 4. 运行测试

### 前置条件

- **单元测试**：无前置条件（无需数据库）
- **集成测试**：运行中的 PostgreSQL 实例，已设置 `DATABASE_URL`
- **E2E 测试**：开发服务器运行中（`deno task dev`），已安装 Chromium（`deno task e2e:install`）

### 验证顺序

每次代码更改后：

```bash
deno fmt                    # 1. 自动格式化
deno task check             # 2. 格式检查 + lint + 类型检查
deno test -A                # 3. 运行测试
deno task e2e               # 4. E2E（如果路由/Island 组件有变更）
```

### 常见失败

| 失败模式 | 可能原因 |
|---|---|
| `error: Database not reachable` | PostgreSQL 未运行 |
| `error: PermissionDenied` | 缺少 `-A` 标志 |
| `page.goto: net::ERR_CONNECTION_REFUSED` | 开发服务器未运行 |
| `Timeout 30000ms exceeded` | 页面加载过慢或选择器未找到 |
| `expect(locator).toBeVisible()` | 元素未渲染 — 检查 Island 组件水合 |

---

## 5. 已知注意事项

- **无共享测试辅助函数**：每个测试文件定义自己的断言辅助函数。尚无 `tests/helpers/` 目录。
- **无测试固件**：集成测试内联创建自己的数据。无共享固件工厂。
- **清理顺序很重要**：始终按依赖反序删除（audit_log → samples → order_items → orders → customers → users）。
- **E2E 测试是串行的**：每个测试使用 `Date.now()` 在邮箱中注册全新用户账号以避免冲突。
- **速率限制测试较慢**：登录速率限制测试进行 11 次连续请求。请预留额外时间。
- **`deno fmt` 排除项**：`_fresh/`、`.agents`、`playwright-report/`、`test-results/` 被排除在格式化之外。
