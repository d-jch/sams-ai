我已阅读每个路由文件、中间件、认证模块、错误处理器和关键库文件。以下是完整审计。

---

# SAMS 路由与架构审计

## 1. 路由图

### 未认证 (`(auth)`)

| 方法     | 路径        | 文件                         |
| -------- | ----------- | ---------------------------- |
| GET/POST | `/login`    | `routes/(auth)/login.tsx`    |
| GET/POST | `/register` | `routes/(auth)/register.tsx` |
| GET      | `/logout`   | `routes/(auth)/logout.tsx`   |

### 根路由

| 方法 | 路径 | 文件                                          |
| ---- | ---- | --------------------------------------------- |
| GET  | `/`  | `routes/index.tsx` → 重定向到 `/login` 或首页 |

### Dashboard (`(dashboard)`) — 需要 `session_id` cookie + `canAccessDashboardPath`

| 方法     | 路径                  | 文件                                             |
| -------- | --------------------- | ------------------------------------------------ |
| GET      | `/customers`          | `routes/(dashboard)/customers/index.tsx`         |
| GET/POST | `/customers/new`      | `routes/(dashboard)/customers/new.tsx`           |
| GET      | `/customers/[id]`     | `routes/(dashboard)/customers/[id]/index.tsx`    |
| GET      | `/orders`             | `routes/(dashboard)/orders/index.tsx`            |
| GET/POST | `/orders/new`         | `routes/(dashboard)/orders/new.tsx`              |
| GET      | `/orders/[id]`        | `routes/(dashboard)/orders/[id]/index.tsx`       |
| GET      | `/samples`            | `routes/(dashboard)/samples/index.tsx`           |
| GET/POST | `/samples/new`        | `routes/(dashboard)/samples/new.tsx`             |
| GET/POST | `/samples/[id]/edit`  | `routes/(dashboard)/samples/[id]/edit.tsx`       |
| GET      | `/samples/[id]`       | `routes/(dashboard)/samples/[id]/index.tsx`      |
| GET      | `/samples/[id]/chain` | `routes/(dashboard)/samples/[id]/chain.tsx`      |
| GET      | `/samples/receive`    | `routes/(dashboard)/samples/receive.tsx`         |
| GET      | `/admin/users`        | `routes/(dashboard)/admin/users/index.tsx`       |
| GET/POST | `/admin/users/new`    | `routes/(dashboard)/admin/users/new.tsx`         |
| GET/POST | `/admin/users/[id]`   | `routes/(dashboard)/admin/users/[id]/index.tsx`  |
| GET      | `/equipment`          | `routes/(dashboard)/equipment/index.tsx`（存根） |
| GET      | `/reagents`           | `routes/(dashboard)/reagents/index.tsx`（存根）  |
| GET      | `/reports`            | `routes/(dashboard)/reports/index.tsx`（存根）   |

### Portal (`portal`) — 需要 `session_id` cookie + `portal:read` 权限

| 方法     | 路径                                     | 文件                                                     |
| -------- | ---------------------------------------- | -------------------------------------------------------- |
| GET      | `/portal`                                | `routes/portal/index.tsx` → 重定向到 `/portal/my-orders` |
| GET/POST | `/portal/my-orders`                      | `routes/portal/my-orders/index.tsx`                      |
| GET/POST | `/portal/my-orders/new`                  | `routes/portal/my-orders/new.tsx`                        |
| GET      | `/portal/my-orders/[id]`                 | `routes/portal/my-orders/[id].tsx`                       |
| GET      | `/portal/my-orders/sanger-template.xlsx` | `routes/portal/my-orders/sanger-template.xlsx.ts`        |
| GET/POST | `/portal/profile`                        | `routes/portal/profile.tsx`                              |

### API v1 (`/api/v1`) — 需要 `session_id` cookie（缺失/过期时返回 JSON 401）

| 方法             | 路径                                                   | 文件                                                            |
| ---------------- | ------------------------------------------------------ | --------------------------------------------------------------- |
| GET              | `/api/v1/health`                                       | `routes/api/v1/health.ts`                                       |
| GET              | `/api/v1/customers`                                    | `routes/api/v1/customers/index.ts`                              |
| POST             | `/api/v1/customers`                                    | `routes/api/v1/customers/index.ts`                              |
| GET/PATCH/DELETE | `/api/v1/customers/[id]`                               | `routes/api/v1/customers/[id].ts`                               |
| GET              | `/api/v1/orders`                                       | `routes/api/v1/orders/index.ts`                                 |
| POST             | `/api/v1/orders`                                       | `routes/api/v1/orders/index.ts`                                 |
| GET/PATCH        | `/api/v1/orders/[id]`                                  | `routes/api/v1/orders/[id].ts`                                  |
| POST             | `/api/v1/orders/[id]/return`                           | `routes/api/v1/orders/[id]/return.ts`                           |
| POST             | `/api/v1/orders/[orderId]/results/upload`              | `routes/api/v1/orders/[orderId]/results/upload.ts`              |
| GET              | `/api/v1/samples`                                      | `routes/api/v1/samples/index.ts`                                |
| POST             | `/api/v1/samples`                                      | `routes/api/v1/samples/index.ts`                                |
| GET/PATCH/POST   | `/api/v1/samples/[id]`                                 | `routes/api/v1/samples/[id].ts`                                 |
| GET              | `/api/v1/samples/barcode/[code]`                       | `routes/api/v1/samples/barcode/[code].ts`                       |
| DELETE           | `/api/v1/results/[resultId]`                           | `routes/api/v1/results/[resultId].ts`                           |
| GET              | `/api/v1/results/[resultId]/download`                  | `routes/api/v1/results/[resultId]/download.ts`                  |
| POST             | `/api/v1/portal/orders/[orderId]/delete`               | `routes/api/v1/portal/orders/[orderId]/delete.ts`               |
| GET              | `/api/v1/portal/orders/[orderId]/results/download-all` | `routes/api/v1/portal/orders/[orderId]/results/download-all.ts` |
| GET              | `/api/v1/portal/results/[resultId]/download`           | `routes/api/v1/portal/results/[resultId]/download.ts`           |

---

## 2. Fresh 2 正确性发现

### F1. `_app.tsx` 使用 `<Partial>` 但无 `<Swap>` 策略 — 需人工确认

- **文件：** `routes/_app.tsx:61`
- 使用 `<Partial name="body"><Component /></Partial>` 配合 `<body>` 上的
  `f-client-nav` 和 `f-view-transition`。这是 Fresh 2 的 Island 组件 SPA
  模式。验证这是有意的 — Fresh 2 的 partial 行为在嵌套布局中可能很微妙。

### F2. 每个表单上的 `f-client-nav={false}` — 与 SPA 导航不一致

- **文件：** `(dashboard)` 和 `portal` 路由中的每个 POST 表单
- 所有表单设置 `f-client-nav={false}`，禁用 Fresh 的客户端表单提交导航。这对
  POST 表单是正确的（强制全页导航），但模式很冗余。考虑使用共享的 `<Form>`
  包装组件。

### F3. `handler` 导出 vs `define.handlers()` — 一致，良好

- 所有路由使用 `export const handler = define.handlers({...})`。这是正确的 Fresh
  2 模式。未发现问题。

### F4. `define.page<typeof handler>` 模式 — 正确

- 所有页面组件正确地从处理器进行类型推断。无问题。

### F5. 布局文件不导出 `handler` — 正确，仅导出默认布局

- `routes/(dashboard)/_layout.tsx` 和 `routes/portal/_layout.tsx` 正确地仅导出
  `define.layout(...)`。良好。

---

## 3. 认证 / RBAC 风险

### A1. `authGuard` 中间件已导出但从未使用

- **文件：** `lib/auth/middleware.ts:33-54`
- `authGuard` 已定义但 `(dashboard)/_middleware.ts` 和 `portal/_middleware.ts`
  都未导入它。两者都内联重复了会话检查逻辑。死代码或遗漏的重构。

### A2. Portal 中间件缺少会话清除 cookie 的 `SameSite` 和 `Secure` 标志

- **文件：** `routes/portal/_middleware.ts:19`
- 设置 `${getSessionCookieName()}=; Path=/; HttpOnly; Max-Age=0` — 缺少
  `SameSite=Strict` 和 `(dashboard)/_middleware.ts:26` 包含的
  `SECURE_FLAG`。不一致的安全态势。

### A3. Dashboard 路由的 UI 页面无逐路由权限检查

- **文件：**
  `routes/(dashboard)/customers/index.tsx`、`orders/index.tsx`、`samples/index.tsx`
  等。
- Dashboard 中间件检查
  `canAccessDashboardPath()`（将前缀映射到权限），但各个页面处理器**不**重新检查
  `hasPermission`。如果用户有 `customer:read` 但没有
  `order:read`，中间件在前缀级别阻止 `/orders/*`。这是正确的但脆弱 — 配置错误的
  `dashboardDestinations` 条目会静默开放访问。考虑在变更性 POST
  处理器上添加纵深防御。

### A4. 管理员用户管理 POST 无显式 `user:*` 权限检查

- **文件：** `routes/(dashboard)/admin/users/[id]/index.tsx:19-62`
- POST 处理器（toggle-active、delete、restore、update）完全依赖 Dashboard
  中间件对 `/admin/users` → `user:read` 的 `canAccessDashboardPath` 检查。但
  POST 操作（delete、update、restore）需要 `user:update` 或 `user:delete` 权限 —
  **这些从未被检查**。任何有 `user:read` 的用户都可以删除/更新/恢复用户。

### A5. 管理员用户创建无显式 `user:create` 权限检查

- **文件：** `routes/(dashboard)/admin/users/new.tsx:11-37`
- POST 处理器未检查
  `hasPermission(ctx.state.user!.permissions, "user:create")`。仅依赖中间件前缀检查
  `user:read`。

### A6. Portal 删除端点使用 `POST` 而无 CSRF 安全的意图验证

- **文件：** `routes/api/v1/portal/orders/[orderId]/delete.ts`
- 这是 `/api/v1/` 下的 POST 端点，使用 `apiAuth`（基于 cookie）。Fresh 的全局
  CSRF 中间件应保护它，但 Portal 的删除-POST
  模式（`routes/portal/my-orders/index.tsx:116-117`）也使用表单 POST —
  两者都受全局 CSRF 中间件保护。**OK 但需验证生产环境的 CSRF origin 配置。**

### A7. 速率限制器是内存中、单进程的 — 不跨实例共享

- **文件：** `lib/auth/ratelimit.ts`
- `attempts` 是普通
  `Map`。如果应用在负载均衡器后运行多个进程，速率限制无效。进程重启时也会重置。

### A8. `requirePermission` 抛出原始 `Response` 对象

- **文件：** `lib/auth/rbac.ts:17-28`
- `throw new Response(...)` 被用作控制流机制。虽然 Fresh 捕获抛出的
  Response，但这是不寻常的模式 — 它混合了错误处理和响应生成。`main.ts` 中的 API
  `onError` 处理器首先检查 `err instanceof Response`，所以这有效，但很脆弱。

---

## 4. API 错误处理风险

### E1. API 路由使用不一致的错误响应形状

- **文件：** `routes/api/v1/customers/index.ts` vs
  `routes/api/v1/samples/index.ts`
- `customers/index.ts:11` 返回 `{ error: { code: "FORBIDDEN" } }`（无 `message`
  字段）
- `samples/index.ts:9` 返回
  `{ error: { code: "FORBIDDEN", message: "Missing permission" } }`
- `main.ts` 中的全局错误处理器始终包含 `message`。各路由处理器应匹配。

### E2. 用户输入的 `parseInt` / `parseFloat` 无验证

- **文件：**
  `routes/api/v1/customers/index.ts:16-17`、`routes/api/v1/orders/index.ts:13-17`、`routes/api/v1/samples/index.ts:13-22`
- `parseInt(url.searchParams.get("page") ?? "1")` — 如果 `page=abc`，`parseInt`
  返回 `NaN`，传播到领域层。也无负值或零值防护。
- Dashboard
  路由中的相同模式：`routes/(dashboard)/customers/index.tsx:10`、`orders/index.tsx:12`、`samples/index.tsx:12`。

### E3. `ctx.state.user!` 非空断言无防护

- **文件：** 每个 API 路由处理器
- 所有 API 处理器使用 `ctx.state.user!.permissions` /
  `ctx.state.user!.id`。`apiAuth` 中间件保证 `user`
  已设置，但如果中间件顺序改变或路由意外未保护，这将抛出令人困惑的
  `Cannot read properties of undefined` 而非清晰的 401。

### E4. `orders/[id]` PATCH 仅处理 `body.status`，忽略所有其他字段

- **文件：** `routes/api/v1/orders/[id].ts:17-31`
- 如果 PATCH body 包含 `status` 以外的字段（如
  `priority`、`dueDate`），它们被静默忽略并返回 400。无指示仅支持通过此端点进行
  `status` 转换。

### E5. `samples/[id]` PATCH 解构了未使用的变量

- **文件：** `routes/api/v1/samples/[id].ts:38`
- `const { status: _, notes: _n, ...fields } = body;` — `_` 和 `_n`
  变量未使用。Deno lint 可能标记此问题。更重要的是，字段更新时 body 中的 `notes`
  被静默丢弃（非状态转换）。

### E6. Portal 结果下载全部将所有文件加载到内存中

- **文件：**
  `routes/api/v1/portal/orders/[orderId]/results/download-all.ts:158-163`
- 对每个文件，`await storage.download(file.storage_key)`
  将整个文件加载到内存，然后全部压缩在一起。对于包含许多 AB1 文件（每个约
  100KB+）的大型订单，这可能导致内存压力。无流式 zip 支持。

### E7. `register.tsx` 吞没事务错误

- **文件：** `routes/(auth)/register.tsx:118`
- `.catch(() => null)`
  在事务上意味着任何数据库错误（约束违规、连接失败）被静默吞没并替换为通用的"注册失败，请重试"消息。这使调试变得困难。

### E8. `health.ts` 在 API 认证中间件后面

- **文件：** `routes/api/v1/health.ts` 在 `routes/api/v1/_middleware.ts` 下
- Health 端点需要认证，因为它在 `api/v1` 目录下，该目录有 `apiAuth`
  中间件。健康检查通常应是未认证的。

---

## 5. 重复路由模式

### D1. Portal 订单删除 — 同一操作的两个端点

- `routes/portal/my-orders/index.tsx:116-117` — 带 `intent=delete` 的表单 POST
  调用 `deletePortalDraftOrder()`
- `routes/api/v1/portal/orders/[orderId]/delete.ts` — API POST 也调用
  `deletePortalDraftOrder()`
- 基于表单的被 Portal UI 使用。API 的似乎未被任何 Island
  组件使用。**需要清理。**

### D2. Dashboard vs API 列表端点 — 重复的查询逻辑

- `routes/(dashboard)/customers/index.tsx` 直接调用 `listCustomers()`
- `routes/api/v1/customers/index.ts` 也用相同参数调用 `listCustomers()`
- 订单和样品相同。Dashboard 页面可以消费 API 端点，但它们直接调用领域函数。这对
  SSR 性能很好，但意味着分页/搜索逻辑在页面模板中重复。

### D3. Sanger 反应表 — 在 Dashboard 和 Portal 中重复

- `routes/(dashboard)/orders/[id]/index.tsx:289-376` — 渲染 Sanger 反应表
- `routes/portal/my-orders/[id].tsx:337-405` — 渲染几乎相同的 Sanger 反应表
- 应是共享组件。

### D4. `formatDate` 函数 — 重复 3 次

- `routes/portal/my-orders/index.tsx:140-144`
- `routes/portal/my-orders/[id].tsx:123-127`
- `routes/(dashboard)/orders/[id]/index.tsx:64-68`
- 应在共享工具中。

### D5. ZIP 创建代码 — 重复

- `routes/api/v1/portal/orders/[orderId]/results/download-all.ts:7-91` — 完整
  CRC32 + ZIP 实现
- `routes/portal/my-orders/sanger-template.xlsx.ts:106-186` — 相同的 CRC32 + ZIP
  实现
- 应提取到 `lib/`。

### D6. `InfoRow` 组件 — 在 Portal 订单详情中内联定义

- `routes/portal/my-orders/[id].tsx:114-121`
- 可以是 Dashboard 订单详情也使用的共享组件。

---

## 6. 前 10 个重构候选

| #  | 优先级 | 发现                                                                   | 文件                                                                   |
| -- | ------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1  | **高** | 管理员用户 POST 处理器缺少权限检查（A4、A5）                           | `routes/(dashboard)/admin/users/[id]/index.tsx`、`admin/users/new.tsx` |
| 2  | **高** | Portal 中间件缺少会话清除 cookie 的 `SameSite=Strict` + `Secure`（A2） | `routes/portal/_middleware.ts`                                         |
| 3  | **高** | Health 端点在认证后面（E8）                                            | `routes/api/v1/health.ts`                                              |
| 4  | **中** | 从两个文件提取 ZIP/CRC32 工具（D5）                                    | `download-all.ts`、`sanger-template.xlsx.ts`                           |
| 5  | **中** | 提取共享的 Sanger 反应表组件（D3）                                     | `orders/[id]/index.tsx`（dashboard + portal）                          |
| 6  | **中** | 提取 `formatDate` 到共享工具（D4）                                     | 3 个文件                                                               |
| 7  | **中** | 移除未使用的 `authGuard` 导出或连接它（A1）                            | `lib/auth/middleware.ts`                                               |
| 8  | **中** | 添加分页输入验证（钳制 page ≥ 1、limit 1–100）（E2）                   | 所有列表 API + Dashboard 路由                                          |
| 9  | **低** | 统一 API 错误响应形状 — 始终包含 `message`（E1）                       | 所有 API 路由                                                          |
| 10 | **低** | 移除重复的 Portal 删除 API 端点（D1）                                  | `routes/api/v1/portal/orders/[orderId]/delete.ts`                      |

---

## 7. 需要的测试

| #  | 测试领域                                                      | 理由                                                                    | 关键文件                                                                              |
| -- | ------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1  | **认证中间件：过期会话 → 重定向 + cookie 清除**               | 验证 Dashboard 和 Portal 中间件中的会话过期处理                         | `routes/(dashboard)/_middleware.ts`、`routes/portal/_middleware.ts`                   |
| 2  | **RBAC：仅 Portal 用户被阻止访问 Dashboard，重定向到 Portal** | `canAccessDashboardPath` + Portal 重定向逻辑有需要覆盖的分支            | `routes/(dashboard)/_middleware.ts:37-42`                                             |
| 3  | **管理员用户 CRUD：权限强制**                                 | 当前管理员 POST 处理器无权限检查 — 编写断言未授权用户返回 403 的测试    | `routes/(dashboard)/admin/users/[id]/index.tsx`                                       |
| 4  | **API：无效参数的分页（NaN、负数、零）**                      | `parseInt("abc")` → `NaN` 未检查传播                                    | 所有 `/api/v1/*/index.ts`                                                             |
| 5  | **API：PATCH /orders/[id] 非状态 body 返回 400**              | 仅处理 `status`；验证其他字段获得适当错误                               | `routes/api/v1/orders/[id].ts`                                                        |
| 6  | **注册：重复邮箱 → 适当错误**                                 | `.catch(() => null)` 吞没所有错误，需要验证面向用户的行为               | `routes/(auth)/register.tsx`                                                          |
| 7  | **Portal 订单所有权：用户 A 无法访问用户 B 的订单**           | 所有权检查使用 `customer.user_id = ${user.id}` — 验证这阻止了跨客户访问 | `routes/portal/my-orders/[id].tsx`、`routes/api/v1/portal/orders/[orderId]/delete.ts` |
| 8  | **结果下载：Portal 所有权检查**                               | 验证 Portal 结果下载正确阻止属于其他客户结果的访问                      | `routes/api/v1/portal/results/[resultId]/download.ts`                                 |
| 9  | **速率限制器：窗口内第 11 次尝试 → 被阻止**                   | 内存速率限制器边界情况                                                  | `lib/auth/ratelimit.ts`                                                               |
| 10 | **CSRF：无 origin 的 POST 到 API → 被拒绝**                   | 验证 Fresh CSRF 中间件阻止跨源 POST                                     | `main.ts:94-98`                                                                       |
| 11 | **样品状态转换：无效转换 → 错误**                             | 状态机的领域逻辑 — 需要测试覆盖                                         | `lib/domain/sample.ts`                                                                |
| 12 | **Sanger 订单验证：严格模式拒绝不完整反应**                   | 提交缺少必需字段的 Portal 订单                                          | `routes/portal/my-orders/new.tsx:48-66`                                               |

---

## 关键问题总结

1. **管理员用户管理无逐操作权限检查** — 任何能查看 `/admin/users`
   的用户都可以删除、更新和恢复用户。这是权限提升漏洞。
2. **Health 端点需要认证** — 负载均衡器和监控工具无法访问。
3. **Portal 中间件会话清除 cookie 安全性低于 Dashboard 中间件** — 缺少
   `SameSite=Strict` 和 `Secure` 标志。
4. **分页参数无输入验证** — 格式错误的查询字符串产生的 `NaN` 传播到 SQL 查询。
