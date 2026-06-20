# 代码第一轮 — 中间件审计修复

**日期**：2026-06-19 **范围**：A2（Portal cookie 标志）、E8（Health
端点认证绕过）

---

## 变更

### A2 — Portal 中间件过期会话 cookie 安全标志

**文件**：`routes/portal/_middleware.ts`

**问题**：Portal 中间件在清除过期会话 cookie 时，`Set-Cookie` 头缺少
`SameSite=Strict` 和条件性 `Secure` 标志。Dashboard
中间件、登出处理器和登录处理器都使用了完整的安全标志：

```
Path=/; HttpOnly; SameSite=Strict; Max-Age=0; (生产环境加 Secure)
```

Portal 中间件使用的是：

```
Path=/; HttpOnly; Max-Age=0
```

**修复**：添加了 `IS_PRODUCTION` / `SECURE_FLAG` 常量（与
`routes/(dashboard)/_middleware.ts` 和 `routes/(auth)/logout.tsx`
中的模式一致），并更新了 `Set-Cookie` 头以包含 `SameSite=Strict` 和条件性
`Secure` 标志。

---

### E8 — `/api/v1/health` 无需认证即可访问

**文件**：routes/api/v1/_middleware.ts`

**问题**：API v1 中间件直接导出
`apiAuth`，每个请求都需要有效会话。`/api/v1/health` 端点（简单的
`{ status: "ok" }`
响应）无法在未认证的情况下访问，使其不适合外部运行时间监控或负载均衡器健康检查。

**修复**：用包装中间件替换了直接的 `apiAuth` 导出，该包装中间件检查
`ctx.url.pathname === "/api/v1/health"` 并调用 `ctx.next()`
跳过该路径的认证。所有其他 API 路径照常委托给 `apiAuth`。

---

## 测试

**文件**：`tests/unit/middleware-audit.test.ts`（6 个测试）

| 测试                     | 描述                                                    |
| ------------------------ | ------------------------------------------------------- |
| A2 — SameSite=Strict     | Cookie 字符串包含 `SameSite=Strict`                     |
| A2 — 生产环境 Secure     | 当 `IS_PRODUCTION=true` 时 Cookie 字符串包含 `; Secure` |
| A2 — 开发环境无 Secure   | 当 `IS_PRODUCTION=false` 时 Cookie 字符串省略 `Secure`  |
| A2 — portal == dashboard | 相同环境下 Portal 和 Dashboard 的 cookie 字符串一致     |
| E8 — 路径匹配            | `/api/v1/health` 匹配绕过条件                           |
| E8 — 其他路径排除        | `/api/v1/orders`、`/api/v1/healthz` 等不匹配            |

### 为何未直接测试中间件

直接测试中间件函数（使用模拟 `ctx` 调用并验证响应）需要模拟 Fresh 的
`define.middleware` 上下文对象和基于数据库的 `getSession`
调用。该项目中现有的单元测试测试纯函数；没有端到端调用 Fresh
中间件。为两个中间件更改添加完整的 Fresh
应用测试工具被认为超出范围。测试改为验证中间件依赖的字符串构建逻辑和路径匹配条件。

---

## 命令与结果

```bash
$ deno fmt
Checked 229 files

$ deno task check
Checked 229 files
Checked 114 files

$ deno test -A tests/unit/middleware-audit.test.ts
running 6 tests ... ok | 6 passed | 0 failed (34ms)
```

---

## 风险

| 风险                                                     | 缓解措施                                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Health 端点现在完全公开 — 完全无认证                     | 该端点仅返回 `{ status: "ok", timestamp }`，无敏感数据。这是健康检查的标准模式。            |
| 基于路径的绕过可通过查询字符串或片段实现                 | Fresh 中的 `ctx.url.pathname` 会剥离查询字符串和片段。匹配是精确的（`===`），而非基于前缀。 |
| `await apiAuth(ctx)` 每个认证 API 调用增加一个额外微任务 | 开销可忽略；`await` 是 `require-await` lint 规则所要求的。                                  |

---

## 后续任务

- **A3**：审查剩余中间件文件的一致性 cookie 处理（如
  `routes/api/v1/portal/_middleware.ts` 如果存在）。
- **E9**：考虑添加 `GET /api/v1/version` 端点用于部署验证（同样公开，类似
  health）。
