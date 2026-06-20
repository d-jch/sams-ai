---
name: sams-ai
description: 在 SAMS 代码库上工作时使用 — 基于 Fresh 2.x + Deno + PostgreSQL 的样品/订单管理系统。涵盖架构、路由模式、数据库规则、认证/RBAC、样品生命周期、验证流程和常见陷阱。在 sams-ai 中进行任何代码更改前请先阅读此文件。
license: MIT
metadata:
  author: d-jch
  version: "1.0"
---

# SAMS Agent 技能

## 何时使用

对 sams-ai 仓库中的**任何**代码更改应用此技能：路由、Island 组件、领域逻辑、数据库迁移、中间件、测试或文档。需要深入了解特定领域时，请阅读 `references/` 中的参考文件。

## 快速概览

```
sams-ai/
├── main.ts              # 应用入口：错误处理器、全局中间件、fsRoutes()
├── utils.ts             # State 接口 + define = createDefine<State>()
├── routes/              # Fresh 2 文件路由
│   ├── (auth)/          # /login, /register, /logout — 无需认证
│   ├── (dashboard)/     # /samples, /orders, /customers, /admin/* — RBAC
│   ├── portal/          # /portal/* — 客户自助服务
│   └── api/v1/          # JSON REST API — apiAuth 中间件
├── islands/             # 客户端水合的 Preact 组件
├── components/          # 仅服务端的 Preact 组件
├── lib/
│   ├── auth/            # 会话、RBAC、中间件、密码、速率限制
│   ├── db/              # 连接池、查询辅助函数、事务、迁移/
│   ├── domain/          # 客户、订单、样品、结果、用户 + types.ts
│   ├── http/            # CSRF、CSP 安全
│   ├── storage/         # 本地 + S3 文件存储
│   ├── errors.ts        # AppError 层级
│   └── audit.ts         # 审计日志写入器
├── tests/               # unit/、integration/、e2e/、pages/
└── assets/              # styles.css (Tailwind + DaisyUI)
```

## 命令 — 每次更改后必须运行

```bash
deno fmt            # 自动格式化
deno task check     # fmt 检查 + lint + 类型检查 (main.ts)
deno test -A        # 所有测试
deno test -A tests/unit/some.test.ts   # 单个文件
```

**规则：`deno task check` 失败时绝不提交或运行。** 先修复格式问题。

---

## Fresh 2.x 规则

### 导入来源

所有路由/中间件/布局从 `../../utils.ts`（相对路径）导入 `define`。`utils.ts` 从 `"fresh"` 导入 `createDefine`。绝不重新定义 State。

### 处理器模式

```typescript
import { define } from "../../utils.ts";

export const handler = define.handlers({
  async GET(ctx) {
    requirePermission(ctx.state.user?.permissions, "sample:read");
    const data = await getSamples();
    return ctx.render({ data });
  },
  async POST(ctx) {
    const form = await ctx.request.formData();
    // ... 处理逻辑
    return new Response(null, {
      status: 303,
      headers: { Location: "/samples" },
    });
  },
});

export default define.page<typeof handler>(({ data }) => {
  return <div>{/* 渲染数据 */}</div>;
});
```

### 中间件模式

```typescript
import { define } from "../../utils.ts";

export default define.middleware(async (ctx) => {
  // 认证检查
  return ctx.next();
});
```

### 布局模式

```typescript
import { define } from "../../utils.ts";

export default define.layout<typeof handler>(({ Component, ...ctx }) => {
  return (
    <Sidebar user={ctx.state.user}>
      <Component />
    </Sidebar>
  );
});
```

### 关键规则

- **POST 重定向**：成功的表单 POST 后始终使用 `303` 和 `Location` 头。绝不直接从 POST 渲染页面。
- **`f-client-nav={false}`**：在需要提交时进行全页导航的 `<form>` 元素上添加。
- **Island 组件 vs 普通组件**：`islands/` = 客户端水合（交互式）；`components/` = 仅服务端。保持 Island 组件精简。
- **Props**：Island 组件仅接收可序列化的数据（不含函数）。
- **样式**：Tailwind 工具类 + DaisyUI（`btn`、`card`、`table`、`badge`）。默认深色主题（`data-theme="dark"`）。中文 UI 文本。

---

## 数据库规则

### 标签模板查询（必须）

```typescript
import { query, queryOne, execute } from "../db/query.ts";

// ✅ 正确 — 参数化
const users = await query<User>`SELECT * FROM users WHERE id = ${userId}`;

// ❌ 绝对禁止 — SQL 注入风险
const users = await query(`SELECT * FROM users WHERE id = ${userId}`);
```

### 映射函数

每个领域文件都有 `rowToXxx()` 函数，将数据库行转换为类型化实体。参见 `lib/domain/customer.ts` 了解模式。

### 软删除

```typescript
// 软删除
await execute`UPDATE customers SET deleted_at = NOW(), deleted_by = ${userId}
  WHERE id = ${id}`;

// 始终过滤
await query`SELECT * FROM customers WHERE deleted_at IS NULL`;
```

### 迁移

`lib/db/migrations/` 中的编号 SQL 文件：`NNN_description.sql`。使用 `deno task migrate` 运行。每个文件在事务中执行。在 `schema_migrations` 中跟踪。

---

## 认证 / RBAC 规则

### 权限格式

`resource:action` — 例如 `sample:read`、`order:create`、`user:delete`。通配符：`*`（超级管理员）、`resource:*`（资源的所有操作）。

### 在路由中检查权限

```typescript
import { requirePermission } from "../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    requirePermission(ctx.state.user?.permissions, "sample:read");
    // 继续处理
  },
});
```

### Portal 资源所有权

Portal 路由必须验证资源属于当前登录的客户：

```typescript
const customer = await getPortalCustomer(ctx.state.user!.id);
if (!customer) throw new NotFoundError("Customer", "for current user");
const order = await getOrderById(orderId);
if (order.customerId !== customer.id) throw new ForbiddenError("Not your order");
```

### 错误类

```typescript
import { NotFoundError, ValidationError, ForbiddenError, ConflictError }
  from "../errors.ts";

throw new NotFoundError("Sample", sampleId);       // 404
throw new ValidationError("样品名称不能为空");        // 400
throw new ForbiddenError("sample:delete");           // 403
throw new ConflictError("订单已提交，无法删除");       // 409
```

API 路由返回 JSON `{ error: { code, message, requestId } }`。UI 路由返回纯文本。

---

## 样品生命周期

```
draft → submitted → registered → received → qc_pending
  → qc_passed / qc_failed
  → in_storage → in_prep → sequencing → analysis
  → completed → archived → destroyed
```

分支：`qc_failed` → `in_storage` 或 `destroyed`；`in_storage` → `returned`。

保管链事件记录在 `sample_custody_events` 表中。状态转换在 `lib/domain/sample.ts` 中验证。

---

## 验证流程

每次代码更改后，按顺序执行：

1. **`deno fmt`** — 自动格式化所有内容
2. **`deno task check`** — 格式检查 + lint + 类型检查
3. **`deno test -A`** — 运行受影响的测试（或全部测试）
4. 如果涉及路由：手动冒烟测试或 E2E 测试（`deno task e2e`）

绝不跳过步骤 1-3。如果 `check` 失败，先修复再继续。

---

## 常见陷阱

| 陷阱 | 修复方法 |
|------|---------|
| 从错误路径导入 `define` | 始终 `from "../../utils.ts"`（相对于路由文件） |
| 忘记 `WHERE deleted_at IS NULL` | 软删除的行会泄漏到结果中 |
| 字符串插值 SQL | 使用标签模板：`` query`...` `` |
| POST 处理器直接渲染页面 | 成功 POST 后返回 `303` 重定向 |
| 缺少 `requirePermission` | 每个 dashboard/API 处理器都需要显式权限检查 |
| Portal 路由跳过所有权检查 | 始终验证 `resource.customerId === customer.id` |
| 向 Island 组件传递函数 | Island 组件仅接受可序列化的 props |
| 在 `deno fmt` 之前运行 `deno task check` | 先格式化，再检查 |
| 使用 `className` 而非 `class` | Preact 原生支持 `class` |
| 忘记在表单上添加 `f-client-nav={false}` | 为全页提交导航添加 |

---

## 参考文件

需要深入了解时请阅读：

| 文件 | 阅读时机 |
|------|---------|
| `references/domain-types.md` | 处理 Sample/Order/Customer 类型、状态枚举、过滤器 |
| `references/auth-flow.md` | 中间件链、会话生命周期、API 认证、速率限制 |
| `references/testing-patterns.md` | 编写或审查测试：Deno 单元测试、集成测试、Playwright POM |
| `references/route-map.md` | 完整端点清单、认证边界、处理器形状 |
| `references/data-dictionary.md` | 数据库模式、实体关系、状态生命周期、SQL 约定 |

---

## 环境变量

| 变量 | 必需 | 描述 |
|------|------|------|
| `DATABASE_URL` | 是 | PostgreSQL 连接字符串 |
| `DENO_ENV` | 否 | `development`（默认）或 `production` |
| `CSRF_ORIGINS` | 生产环境 | 逗号分隔的允许来源 |
| `STORAGE_DRIVER` | 否 | `local`（默认）或 `s3` |
| `DB_POOL_SIZE` | 否 | 默认 20 |

## 技术栈

- **运行时**：Deno（最新稳定版）
- **框架**：Fresh 2.x（`jsr:@fresh/core@^2.3.3`）
- **UI**：Preact + `@preact/signals`
- **样式**：Tailwind CSS 4 + DaisyUI 5
- **数据库**：PostgreSQL 18.4，通过 `jsr:@db/postgres@^0.19`
- **测试**：Deno 测试（单元/集成）、Playwright（E2E）
- **无 Node.js API** — 使用 `@std/*` Deno 标准库
