# SAMS 认证流程参考

## 中间件链

```
请求
  → main.ts 全局中间件（requestId、计时、日志）
    → CSRF + CSP 中间件
      → 路由组中间件：
        (auth)：     无（login/register 是公开的）
        (dashboard)：_middleware.ts → authGuard → RBAC
        portal：     _middleware.ts → authGuard → 客户角色
        api/v1：     _middleware.ts → apiAuth（或 health 绕过）
```

## 会话生命周期

1. **登录**（`routes/(auth)/login.tsx`）：验证凭据，通过 `lib/auth/session.ts` 创建会话，设置 `session_id` cookie。
2. **Cookie**：`session_id=<uuid>; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800`（生产环境加 `Secure`）。8 小时 TTL。
3. **认证中间件**（`lib/auth/middleware.ts`）：读取 `session_id` cookie，调用 `getSession()`，填充 `ctx.state.user` 和 `ctx.state.session`。
4. **登出**（`routes/(auth)/logout.tsx`）：从数据库删除会话，使用 `Max-Age=0` 清除 cookie。

## RBAC

### 权限格式

`resource:action` 字符串存储在用户的 `permissions` 数组中。

常用权限：
- `sample:read`、`sample:create`、`sample:update`、`sample:delete`
- `order:read`、`order:create`、`order:update`
- `customer:read`、`customer:create`、`customer:update`、`customer:delete`
- `user:read`、`user:create`、`user:update`、`user:delete`
- `result:upload`、`result:read`、`result:delete`
- `portal:read`、`sample:own`、`order:own`

### 通配符

- `*` — 超级管理员，所有权限
- `resource:*` — 资源的所有操作（例如 `sample:*`）

### 检查方法

```typescript
import { hasPermission, requirePermission } from "../lib/auth/rbac.ts";

// 返回布尔值
hasPermission(ctx.state.user?.permissions, "sample:read");

// 缺少权限时抛出 403 Response
requirePermission(ctx.state.user?.permissions, "sample:read");
```

`requirePermission` 抛出一个 `Response` 对象（而非 Error），Fresh 会捕获并直接返回。

## Portal 认证

Portal 路由使用单独的中间件：
1. 验证会话（与 dashboard 相同）
2. 验证用户有链接的客户记录
3. 所有资源访问检查 `resource.customerId === customer.id`

## API 认证

`routes/api/v1/_middleware.ts` 使用 `apiAuth` 来验证 API 请求的 `session_id` cookie。`/api/v1/health` 端点豁免（公开）。

## 密码哈希

`lib/auth/password.ts` — PBKDF2，100,000 次迭代。函数：`hashPassword(plain)`、`verifyPassword(plain, hash)`。

## 速率限制

`lib/auth/ratelimit.ts` — 内存速率限制器。应用于登录和注册端点。

## 错误处理

`lib/errors.ts` 定义 `AppError` 层级：

| 类 | 代码 | 状态码 |
|----|------|--------|
| `NotFoundError` | `NOT_FOUND` | 404 |
| `ValidationError` | `VALIDATION_ERROR` | 400 |
| `ForbiddenError` | `FORBIDDEN` | 403 |
| `UnauthorizedError` | `UNAUTHORIZED` | 401 |
| `ConflictError` | `CONFLICT` | 409 |

`main.ts` 中的全局处理器：
- API 路由（`/api/*`）：返回 JSON `{ error: { code, message, requestId } }`
- UI 路由：返回纯文本 `${code}: ${message}`

`rbac.ts` 中的 `requirePermission` 抛出原始 `Response`（403 JSON），而非 `AppError`。这是一个不同的模式 — 全局错误处理器不会拦截它。

## CSRF 防护

在 `main.ts` 中通过 `csrf({ origin: csrfOriginsForEnv() })` 配置。生产环境必须设置 `CSRF_ORIGINS` 环境变量。表单使用 POST 配合框架内置的 CSRF token 处理。
