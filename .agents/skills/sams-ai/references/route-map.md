# SAMS 路由地图

所有路由组、端点、认证边界、中间件和处理器形状的完整清单。

## 路由组概览

| 组 | 路径前缀 | 认证 | 中间件 | 布局 |
|---|---|---|---|---|
| `(auth)` | `/login`, `/register`, `/logout` | 无（公开） | 无 | `_app.tsx` |
| `(dashboard)` | `/samples`, `/orders`, `/customers`, `/admin/*`, `/equipment`, `/reagents`, `/reports` | 会话 + RBAC | `_middleware.ts` | `_layout.tsx` (Sidebar) |
| `portal` | `/portal/*` | 会话 + 客户角色 | `_middleware.ts` | `_layout.tsx` |
| `api/v1` | `/api/v1/*` | 会话 cookie（`/health` 除外） | `_middleware.ts` | 无（JSON） |

---

## 认证组 — `routes/(auth)/`

公开路由，无中间件。如果已认证，登录页通过 `getAuthenticatedHome()` 重定向到对应的首页。

### `GET /login` — `routes/(auth)/login.tsx`

- **认证**：无（重定向已认证用户）
- **处理器**：`define.handlers({ GET, POST })`
- **GET**：如果 `ctx.state.user` 存在，重定向到首页。否则渲染登录表单。
- **POST**：验证标识符 + 密码，速率限制，创建会话，设置 `session_id` cookie（HttpOnly, SameSite=Strict, 8 小时 TTL, 生产环境加 Secure）。返回 `303` 重定向到首页。
- **页面**：`define.page<typeof handler>` — 带 `f-client-nav={false}` 的登录表单
- **错误处理**：失败时返回 `page({ error: "..." })`（渲染行内错误提示）
- **测试**：`tests/e2e/auth/login.spec.ts`

### `GET /register` — `routes/(auth)/register.tsx`

- **认证**：无
- **处理器**：`define.handlers({ GET, POST })`
- **POST**：创建用户 + 客户记录，成功后重定向到 `/login`
- **页面**：带密码确认的注册表单（客户端通过 Island 组件），中文 UI 文本
- **测试**：`tests/e2e/auth/register.spec.ts`

### `GET /logout` — `routes/(auth)/logout.tsx`

- **认证**：无（如果会话存在则删除）
- **处理器**：从数据库删除会话，使用 `Max-Age=0` 清除 cookie，重定向到 `/login`
- **测试**：`tests/e2e/auth/logout.spec.ts`

---

## Dashboard 组 — `routes/(dashboard)/`

面向员工的管理 UI。所有路由都需要认证和 RBAC 权限。

### 中间件 — `routes/(dashboard)/_middleware.ts`

1. 通过 `getSessionId()` 读取 `session_id` cookie
2. 无会话 → 重定向到 `/login`
3. 会话过期 → 重定向到 `/login` + 清除 cookie
4. 填充 `ctx.state.user` 和 `ctx.state.session`
5. 仅 Portal 用户（有 `portal:read` 但无 dashboard 访问权限）→ 重定向到 `/portal`
6. 检查 `canAccessDashboardPath()` 与用户权限的匹配 → 拒绝时返回 403

### 布局 — `routes/(dashboard)/_layout.tsx`

侧边栏布局，根据用户权限显示导航链接。使用 `Sidebar` 组件。

### 样品 — `routes/(dashboard)/samples/`

| 方法 | 路径 | 文件 | 权限 | 处理器形状 |
|---|---|---|---|---|
| GET | `/samples` | `index.tsx` | `sample:read` | `define.handlers` → `page()` |
| GET | `/samples/new` | `new.tsx` | `sample:create` | `define.handlers` → `page()` |
| POST | `/samples/new` | `new.tsx` | `sample:create` | 创建样品 → `303` 重定向 |
| GET | `/samples/receive` | `receive.tsx` | `sample:update` | 条码扫描页面 |
| POST | `/samples/receive` | `receive.tsx` | `sample:update` | 接收样品 → `303` 重定向 |
| GET | `/samples/[id]` | `[id]/index.tsx` | `sample:read` | 样品详情页 |
| GET | `/samples/[id]/edit` | `[id]/edit.tsx` | `sample:update` | 编辑表单 |
| POST | `/samples/[id]/edit` | `[id]/edit.tsx` | `sample:update` | 更新样品 → `303` 重定向 |
| GET | `/samples/[id]/chain` | `[id]/chain.tsx` | `sample:read` | 保管链视图 |

### 订单 — `routes/(dashboard)/orders/`

| 方法 | 路径 | 文件 | 权限 | 处理器形状 |
|---|---|---|---|---|
| GET | `/orders` | `index.tsx` | `order:read` | `define.handlers` → `page()` |
| GET | `/orders/new` | `new.tsx` | `order:create` | `define.handlers` → `page()` |
| POST | `/orders/new` | `new.tsx` | `order:create` | 创建订单 → `303` 重定向 |
| GET | `/orders/[id]` | `[id]/index.tsx` | `order:read` | 订单详情页 |

### 客户 — `routes/(dashboard)/customers/`

| 方法 | 路径 | 文件 | 权限 | 处理器形状 |
|---|---|---|---|---|
| GET | `/customers` | `index.tsx` | `customer:read` | `define.handlers` → `page()` |
| GET | `/customers/new` | `new.tsx` | `customer:create` | `define.handlers` → `page()` |
| POST | `/customers/new` | `new.tsx` | `customer:create` | 创建客户 → `303` 重定向 |
| GET | `/customers/[id]` | `[id]/index.tsx` | `customer:read` | 客户详情页 |

### 管理员用户 — `routes/(dashboard)/admin/users/`

| 方法 | 路径 | 文件 | 权限 | 处理器形状 |
|---|---|---|---|---|
| GET | `/admin/users` | `index.tsx` | `user:read` | `define.handlers` → `page()` |
| GET | `/admin/users/new` | `new.tsx` | `user:create` | `define.handlers` → `page()` |
| POST | `/admin/users/new` | `new.tsx` | `user:create` | 创建用户 → `303` 重定向 |
| GET | `/admin/users/[id]` | `[id]/index.tsx` | `user:read` | 用户详情页 |

### 其他 Dashboard 路由

| 方法 | 路径 | 文件 | 权限 |
|---|---|---|---|
| GET | `/equipment` | `equipment/index.tsx` | `equipment:read` |
| GET | `/reagents` | `reagents/index.tsx` | `reagent:read` |
| GET | `/reports` | `reports/index.tsx` | `report:read` |

---

## Portal 组 — `routes/portal/`

客户自助门户。需要认证并具有 `portal:read` 权限。

### 中间件 — `routes/portal/_middleware.ts`

1. 读取 `session_id` cookie
2. 无会话 → 重定向到 `/login`
3. 会话过期 → 重定向到 `/login` + 清除 cookie
4. 填充 `ctx.state.user` 和 `ctx.state.session`
5. 非客户角色（无 `portal:read`）→ 重定向到 `/samples`
6. 继续到路由处理器

### 布局 — `routes/portal/_layout.tsx`

Portal 专用布局（与 dashboard 不同的侧边栏/导航）。

### Portal 路由

| 方法 | 路径 | 文件 | 处理器形状 |
|---|---|---|---|
| GET | `/portal` | `index.tsx` | 重定向到 `/portal/my-orders` (302) |
| GET | `/portal/my-orders` | `my-orders/index.tsx` | 当前客户的订单列表 |
| GET | `/portal/my-orders/new` | `my-orders/new.tsx` | 新建 Sanger 订单表单 |
| POST | `/portal/my-orders/new` | `my-orders/new.tsx` | 保存草稿或提交订单 |
| GET | `/portal/my-orders/[id]` | `my-orders/[id].tsx` | 订单详情视图 |
| GET | `/portal/profile` | `profile.tsx` | 客户资料视图 |
| GET | `/portal/my-orders/sanger-template.xlsx` | `my-orders/sanger-template.xlsx.ts` | Excel 模板下载 |

### Portal 资源所有权模式

Portal 路由验证资源所有权：

```typescript
const customer = await getPortalCustomer(ctx.state.user!.id);
if (!customer) throw new NotFoundError("Customer", "for current user");
const order = await getOrderById(orderId);
if (order.customerId !== customer.id) throw new ForbiddenError("Not your order");
```

---

## API v1 组 — `routes/api/v1/`

JSON REST API。所有端点返回 `Response.json()`。通过会话 cookie 认证。

### 中间件 — `routes/api/v1/_middleware.ts`

1. `/api/v1/health` → 跳过认证（公开）
2. 所有其他路径 → `apiAuth`（验证会话 cookie，缺失/过期时返回 401 JSON）

### API 端点

| 方法 | 路径 | 文件 | 权限 | 描述 |
|---|---|---|---|---|
| GET | `/api/v1/health` | `health.ts` | 无 | 健康检查（`{ status: "ok" }`） |
| GET | `/api/v1/samples` | `samples/index.ts` | `sample:read` | 列出样品（分页） |
| POST | `/api/v1/samples` | `samples/index.ts` | `sample:create` | 创建样品 |
| GET | `/api/v1/samples/[id]` | `samples/[id].ts` | `sample:read` | 按 ID 获取样品 |
| PUT | `/api/v1/samples/[id]` | `samples/[id].ts` | `sample:update` | 更新样品 |
| GET | `/api/v1/samples/barcode/[code]` | `samples/barcode/[code].ts` | `sample:read` | 按条码查找样品 |
| GET | `/api/v1/orders` | `orders/index.ts` | `order:read` | 列出订单（分页） |
| POST | `/api/v1/orders` | `orders/index.ts` | `order:create` | 创建订单 |
| GET | `/api/v1/orders/[id]` | `orders/[id].ts` | `order:read` | 按 ID 获取订单 |
| POST | `/api/v1/orders/[id]/return` | `orders/[id]/return.ts` | `order:update` | 将订单退回草稿 |
| POST | `/api/v1/orders/[orderId]/results/upload` | `orders/[orderId]/results/upload.ts` | `result:upload` | 上传结果文件 |
| GET | `/api/v1/customers` | `customers/index.ts` | `customer:read` | 列出客户（分页） |
| POST | `/api/v1/customers` | `customers/index.ts` | `customer:create` | 创建客户 |
| GET | `/api/v1/customers/[id]` | `customers/[id].ts` | `customer:read` | 按 ID 获取客户 |
| PUT | `/api/v1/customers/[id]` | `customers/[id].ts` | `customer:update` | 更新客户 |
| GET | `/api/v1/results/[resultId]` | `results/[resultId].ts` | `result:read` | 获取结果文件元数据 |
| DELETE | `/api/v1/results/[resultId]` | `results/[resultId].ts` | `result:delete` | 软删除结果文件 |
| GET | `/api/v1/results/[resultId]/download` | `results/[resultId]/download.ts` | `result:read` | 下载结果文件 |
| POST | `/api/v1/portal/orders/[orderId]/delete` | `portal/orders/[orderId]/delete.ts` | `order:own` | 删除 Portal 草稿订单 |
| GET | `/api/v1/portal/orders/[orderId]/results/download-all` | `portal/orders/[orderId]/results/download-all.ts` | `order:own` | 下载所有结果为 ZIP |
| GET | `/api/v1/portal/results/[resultId]/download` | `portal/results/[resultId]/download.ts` | `result:own` | 下载 Portal 结果文件 |

### API 响应形状

**成功（分页）**：
```json
{
  "data": [...],
  "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}
```

**成功（单条）**：
```json
{ "data": { ... } }
```

**错误**：
```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Missing permission: sample:read",
    "requestId": "abc123"
  }
}
```

---

## 根路由

### `GET /` — `routes/index.tsx`

- **认证**：无
- **处理器**：渲染着陆页或根据认证状态重定向

---

## 全局布局 — `routes/_app.tsx`

- **认证**：无
- **用途**：根 HTML 外壳，加载 Tailwind CSS，设置 `data-theme="dark"`
- **说明**：所有页面在此布局内渲染

---

## 关键模式

### POST 重定向约定

所有成功的 POST 处理器返回 `303` 重定向：

```typescript
return new Response(null, {
  status: 303,
  headers: { Location: "/samples" },
});
```

或使用 Fresh 的重定向辅助函数：

```typescript
return ctx.redirect("/samples", 303);
```

### 表单导航

需要全页导航（非客户端）的表单使用：

```html
<form method="POST" f-client-nav={false}>
```

### 权限检查

Dashboard 和 API 路由显式检查权限：

```typescript
// Dashboard 路由（抛出 Response）
requirePermission(ctx.state.user?.permissions, "sample:read");

// API 路由（返回 JSON）
if (!hasPermission(ctx.state.user!.permissions, "sample:read")) {
  return Response.json({
    error: { code: "FORBIDDEN", message: "Missing permission" },
  }, { status: 403 });
}
```

### 处理器 + 页面模式

```typescript
export const handler = define.handlers({
  async GET(ctx) {
    requirePermission(ctx.state.user?.permissions, "sample:read");
    const data = await getSamples();
    return ctx.render({ data });
  },
});

export default define.page<typeof handler>(({ data }) => {
  return <div>{/* render data */}</div>;
});
```
