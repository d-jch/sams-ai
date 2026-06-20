# SAMS Fresh 2 / Deno 框架审计

**日期：** 2026-06-20 **范围：** Fresh 2.x 路由、中间件、布局、Island
组件、Preact 集成、Vite/Tailwind/DaisyUI、Deno 任务/导入、测试模式、部署
**审计人：** Claude Code 自动化多视角审查

---

## 执行摘要

SAMS 使用 Fresh 2.x (`jsr:@fresh/core@^2.3.3`)，配合 Preact、Tailwind CSS
4、DaisyUI 5 和 Vite
7。框架使用总体正确且一致。主要关注点包括死代码（`BarcodeLabel.tsx`、`ResultUpload.tsx`）、大量
UI 重复（侧边栏组件）、Island 组件缺少错误边界、领域逻辑中的 N+1
查询模式，以及领域函数零测试覆盖。测试基础设施存在一个阻塞性的页面对象选择器
bug，导致 3 个以上 E2E 测试无法通过。

---

## 1. Fresh 2 路由模式

### 1.1 路由结构 — ✅ 正确

- 路由组：`(auth)`、`(dashboard)`、`portal`、`api/v1` —— 每个组都有独立的
  `_middleware.ts` 和 `_layout.tsx`。
- 通过 `main.ts:130` 中的 `app.fsRoutes()` 实现基于文件的路由。
- **评估：** 结构清晰、组织良好，遵循 Fresh 2 约定。

### 1.2 处理器 + 页面模式 — ✅ 一致

- 所有路由使用 `export const handler = define.handlers({...})` 配合
  `export default define.page<typeof handler>(({ data }) => ...)`。
- 通过 `typeof handler` 从处理器到页面的类型推断正确。
- **评估：** 无问题。全部 35 个路由文件保持一致。

### 1.3 POST 重定向约定 — ✅ 正确

- 所有成功的 POST 处理器返回
  `new Response(null, { status: 303, headers: { Location: "..." } })`。
- 所有表单使用 `f-client-nav={false}` 以在提交时进行整页导航。
- **评估：** 正确的 Fresh 2 模式。防止刷新时重复提交表单。

### 1.4 `_app.tsx` 中的 `<Partial>` 用法 — ⚠️ 需要验证

- **文件：** `routes/_app.tsx:61`
- 使用 `<Partial name="body"><Component /></Partial>`，并在 `<body>` 上设置了
  `f-client-nav` 和 `f-view-transition`。这是 Fresh 2 的 Island SPA 模式。
- **风险：** Fresh 2 的 partial
  行为在嵌套布局中可能比较微妙。需验证这是有意为之，且 partial
  导航在各路由组之间正常工作。
- **严重等级：** LOW（目前功能正常；需手动测试验证）

---

## 2. 中间件

### 2.1 中间件链 — ✅ 正确

- **文件：** `main.ts:91-125`
- 顺序：`staticFiles()` → `trailingSlashes("never")` → `csp(...)` → `csrf(...)`
  → 请求 ID/计时中间件 → 路由组中间件。
- **评估：** 顺序正确。CSP/CSRF 在路由处理器之前全局应用。

### 2.2 `authGuard` 导出 — ⚠️ 死代码

- **文件：** `lib/auth/middleware.ts:33-54`
- `authGuard` 已定义并导出，但没有任何路由导入它。`(dashboard)/_middleware.ts`
  和 `portal/_middleware.ts` 都内联重复了会话检查逻辑。
- **严重等级：** LOW（死代码，造成维护混淆）
- **修复：** 要么接入使用，要么移除导出。

### 2.3 错误处理器 — ✅ 结构良好

- **文件：** `main.ts:11-74`
- `/api`（JSON）和 `*`（纯文本）分别有独立的错误处理器。`requirePermission`
  抛出的 `Response` 对象被捕获并原样返回。`AppError` 子类映射到正确的 HTTP
  状态码。
- **评估：** 错误处理健壮。无问题。

### 2.4 `requirePermission` 抛出 Response — ⚠️ 非常规模式

- **文件：** `lib/auth/rbac.ts:17-28`
- 使用 `throw new Response(...)` 进行控制流。Fresh 会捕获抛出的
  Response，但任何检查 `instanceof Error` 的 `catch (err)` 都会漏掉它。
- **严重等级：** LOW（在 Fresh 上下文中正确，但如果代码在 Fresh 外复用则脆弱）
- **风险：** 如果领域函数在期望 `Error` 的 `try/catch` 中调用
  `requirePermission`，Response 会作为未处理异常传播。

---

## 3. Island 组件

### 3.1 Island 组件清单（9 个 Island）

| Island                 | 状态          | 备注                                            |
| ---------------------- | ------------- | ----------------------------------------------- |
| `BarcodePrint`         | ⚠️ XSS 风险   | `document.write` 使用未清理的 SVG（见安全审计） |
| `BarcodeScanner`       | ✅            | 使用 `useSignal`，正确的 Island 模式            |
| `OrderDeleteButton`    | ✅            | 简单的 confirm+fetch 模式                       |
| `OrderReturnButton`    | ✅            | 简单的 confirm+fetch 模式                       |
| `ReactionUploadButton` | ✅            | 通过隐藏 input 实现文件上传                     |
| `RegistrationForm`     | ✅            | 良好的 ARIA 属性，密码验证                      |
| `ResultUpload`         | ⚠️ 死代码     | 没有任何路由导入                                |
| `SangerReactionTable`  | ✅            | 复杂但正确的基于 ref 的状态同步                 |
| `ThemeToggle`          | ⚠️ 水合不匹配 | 初始信号与 DOM 状态不一致                       |

### 3.2 死代码：`BarcodeLabel.tsx` 和 `ResultUpload.tsx`

- **文件：** `components/BarcodeLabel.tsx` — 使用 `useRef`/`useEffect` 但位于
  `components/`（而非 `islands/`）。Fresh
  不会在客户端水合此组件。没有任何路由导入。
- **文件：** `islands/ResultUpload.tsx` — 没有任何路由导入。
- **严重等级：** LOW（混淆贡献者，如被意外导入会增加包体积）
- **修复：** 删除这两个文件，或在需要时将 `BarcodeLabel` 移至 `islands/`。

### 3.3 `BarcodeLabel` 使用 Hooks 但不是 Island — ⚠️ 潜在 Bug

- **文件：** `components/BarcodeLabel.tsx`
- 使用 `useRef` 和 `useEffect` 但位于 `components/`。如果被导入到路由中，条码
  SVG 将永远不会在客户端渲染。
- **严重等级：** LOW（当前是死代码，但对将来使用是个陷阱）

### 3.4 ThemeToggle 水合不匹配 — ⚠️

- **文件：** `islands/ThemeToggle.tsx:5-11`
- 通过 `useSignal(false)` 将 `isLight` 初始化为 `false`（深色），然后在
  `useEffect` 中从 DOM 同步。在 HTML
  解析和水合之间的窗口期，切换复选框状态与实际主题不匹配（由
  `static/theme-init.js` 设置）。
- **严重等级：** LOW（仅视觉闪烁，主题本身正确）
- **修复：** 在信号初始化期间读取 `localStorage.getItem("theme")`。

### 3.5 Signal 与 useState 混用 — ⚠️ 不一致

- `BarcodeScanner` 使用来自 `@preact/signals` 的 `useSignal`。所有其他 Island
  组件使用 `useState`。功能正常但不一致。
- **严重等级：** LOW（代码风格）

### 3.6 无错误边界 — ⚠️

- 没有任何 Island 组件有错误边界。任何 Island
  组件的渲染错误都会导致整个页面崩溃。
- **严重等级：** LOW-MEDIUM（对用户体验有影响）
- **修复：** 为关键 Island 组件添加错误边界包装器。

---

## 4. 组件

### 4.1 侧边栏重复 — 🟡 MEDIUM

- **文件：** `components/Sidebar.tsx`（279
  行）、`components/PortalSidebar.tsx`（202 行）
- 约 80%
  结构相同：相同的抽屉模式、移动端顶部栏、logo、导航结构、系统状态页脚、ThemeToggle、用户信息区域。
- **差异：** `Sidebar` 按权限过滤导航；`PortalSidebar` 使用硬编码项。
- **严重等级：** MEDIUM（维护负担，约 200 行重复代码）
- **修复：** 提取共享的
  `<AppSidebar navItems={...} subtitle={...} variant={...}>`。

### 4.2 确认按钮模式重复 — ⚠️

- **文件：** `islands/OrderDeleteButton.tsx`（47
  行）、`islands/OrderReturnButton.tsx`（51 行）
- 几乎相同：`useState(false)` 用于加载状态、`confirm()`、`fetch` POST、错误时
  `alert()`、成功时重定向。
- **严重等级：** LOW（代码重复）
- **修复：** 提取 `<ConfirmActionButton>` Island 组件。

### 4.3 文件上传模式重复 — ⚠️

- **文件：** `islands/ReactionUploadButton.tsx`、`islands/ResultUpload.tsx`
- 两者都创建隐藏的 `<input type="file">`，附加 `onchange`，通过 `FormData`
  上传。
- **严重等级：** LOW
- **修复：** 提取 `useFileUpload(apiUrl, acceptMap)` hook。

### 4.4 `formatDate` 重复 — ⚠️

- 在 3
  个路由文件中重复：`portal/my-orders/index.tsx:140-144`、`portal/my-orders/[id].tsx:123-127`、`(dashboard)/orders/[id]/index.tsx:64-68`。
- **严重等级：** LOW
- **修复：** 提取到 `lib/format.ts`。

---

## 5. Vite / Tailwind / DaisyUI 集成

### 5.1 Vite 7 配置 — ✅

- **文件：** `deno.json:4` — `deno task dev` 运行 `deno run -A npm:vite@^7.1.3`
- **文件：** `vite.config.ts`（如存在）— 使用 `@fresh/plugin-vite`
- **评估：** 标准的 Fresh 2 + Vite 设置。

### 5.2 Tailwind CSS 4 — ✅

- 使用 `@tailwindcss/vite` 插件。Tree-shaking 移除未使用的类。
- **文件：** `assets/styles.css` — Tailwind + DaisyUI 配置。

### 5.3 DaisyUI 5 — ✅

- 一致使用 DaisyUI
  组件类（`btn`、`card`、`table`、`badge`、`alert`、`drawer`、`menu`）。
- 通过 `data-theme="dark"` 设置默认深色主题。

### 5.4 Google Fonts — ⚠️ 渲染阻塞

- `_app.tsx` 中的 Google Fonts `<link>` 标签会阻塞渲染。
- **严重等级：** LOW（性能问题，非安全问题）
- **修复：** 使用 `font-display: swap` 或自托管字体。

---

## 6. Deno 任务 / 导入

### 6.1 任务定义 — ✅

- **文件：** `deno.json:3-17`
- 所有任务已定义：`dev`、`build`、`start`、`check`、`migrate`、`seed`、`test`、`e2e`
  等。
- `check` 运行 `fmt --check` + `lint` + `type check` —— 良好的 CI 门禁。

### 6.2 导入映射 — ✅

- **文件：** `deno.json:24-44`
- 所有导入使用 JSR（`jsr:@fresh/core`、`jsr:@std/*`）或 npm 说明符。
- `@/` 路径别名映射到 `./` 根目录。
- **评估：** 导入映射清晰。无 `https://deno.land/` URL（测试文件除外）。

### 6.3 编译器选项 — ✅

- `jsx: "precompile"`、`jsxImportSource: "preact"` —— 对 Fresh 2 正确。
- `jsxPrecompileSkipElements` 列出绕过预编译的元素（对 Fresh 内部正确）。

---

## 7. 数据库层

### 7.1 标签模板查询 — ✅ 安全

- **文件：** `lib/db/query.ts`
- `buildQuery()` 将标签模板转换为参数化查询。所有领域函数使用此路径。

### 7.2 N+1 查询模式 — 🟡 MEDIUM

- **文件：** `lib/domain/result.ts:69-133`
  - `getReactionsByOrderItemId` 获取反应后，循环逐个获取 result_files。
  - `getResultsByOrderId` 相同模式。
  - **修复：** 使用单次 JOIN 或 `WHERE reaction_id = ANY($1)`。
- **文件：** `lib/domain/user.ts:104-112`
  - `listUsers` 在循环中逐个获取用户角色。
  - **修复：** JOIN 或批量查询。
- **严重等级：** MEDIUM（记录数量多时性能下降）

### 7.3 连接池 — ✅ 有注意事项

- **文件：** `lib/db/pool.ts`
- 连接池大小默认为 20（可通过 `DB_POOL_SIZE` 配置）。懒连接。
- **缺口：** 无超时或队列深度监控。高负载时连接池可能饥饿。
- **严重等级：** LOW

### 7.4 事务模式 — ✅

- **文件：** `lib/db/transaction.ts`
- `withTransaction<T>()` 将客户端操作包装在事务中。在领域函数中使用正确。

### 7.5 迁移运行器 — ⚠️ 无回滚

- **文件：** `lib/db/migrations/runner.ts`
- 仅支持 `up` 和 `status`。无 `down`
  或回滚。批量迁移中途失败会导致不一致状态（虽然每个迁移都包装在事务中）。
- **严重等级：** LOW（运维风险）

### 7.6 迁移与种子数据冲突 — ⚠️

- `010_seed_roles.sql` 和 `lib/db/seed.ts` 都使用 `ON CONFLICT ... DO UPDATE`
  插入相同的角色行。最后运行的静默胜出。
- **严重等级：** LOW（幂等但令人困惑）

---

## 8. 领域层

### 8.1 领域层代码重复 — ⚠️

- **Portal 订单删除逻辑** 在 `lib/domain/order.ts` 中的 `deletePortalDraftOrder`
  和 `replacePortalOrderChildren` 之间重复。
- **撤销 vs. 退回** — `revokePortalOrder` 和 `returnOrder` 核心逻辑几乎相同。
- **代码生成** — 相同的 `SELECT 'PREFIX-' || ... || LPAD(nextval(...))` 模式在
  `customer.ts`、`order.ts`、`sample.ts` 中重复。
- **严重等级：** LOW（维护负担）
- **修复：** 提取共享辅助函数。

### 8.2 13 个路由文件绕过领域层 — ⚠️

- 13 个路由文件直接导入
  `query`/`queryOne`/`execute`，绕过领域验证、审计日志和权限检查。
- **严重等级：** LOW-MEDIUM（一致性、纵深防御）
- **文件：** 列于 `lib-audit.md` 第 10 节。

---

## 9. 测试模式

### 9.1 E2E 页面对象选择器 Bug — 🔴 阻塞

- **文件：** `tests/pages/LoginPage.ts:15`、`tests/pages/RegisterPage.ts:25`
- 两者都使用 `.sams-alert-error` 选择器，但实际路由渲染的错误使用类
  `alert alert-error`。
- **影响：** 每个断言错误提示可见性的测试都会失败：
  - `login.spec.ts` — "shows error on wrong credentials"
  - `login.spec.ts` — "rate limit shows retry message"
  - `register.spec.ts` — "preserves non-sensitive fields when email is taken"
- **严重等级：** HIGH（3 个以上 E2E 测试必定失败）
- **修复：** 将选择器改为 `.alert.alert-error`。
- **验证：** `deno task e2e` — 目前这些测试无法通过。

### 9.2 已弃用的 Playwright API — ⚠️

- **文件：**
  `tests/pages/LoginPage.ts:26-29`、`tests/pages/RegisterPage.ts:40-43`
- `page.waitForNavigation({ waitUntil: "load" })` 在 Playwright ≥1.44 中已弃用。
- **修复：** 使用 `page.waitForURL()` 或 `page.waitForLoadState()`。

### 9.3 速率限制测试脆弱性 — ⚠️

- **文件：** `tests/e2e/auth/login.spec.ts:44-52`
- 发送 11 次登录尝试。如果速率限制阈值变化，测试会静默失败。

### 9.4 `networkidle` 等待 — ⚠️ 不稳定

- **文件：** `tests/e2e/portal/sanger-order.spec.ts:31`
- `page.waitForLoadState("networkidle")` 本质上不稳定。

### 9.5 基于时间戳的邮箱冲突 — ⚠️

- **文件：** `tests/e2e/portal/sanger-order.spec.ts:8`
- 邮箱中使用 `Date.now()`。并行测试运行可能冲突。

### 9.6 领域函数零单元测试 — 🔴

- `lib/domain/customer.ts`、`order.ts`、`sample.ts`、`user.ts`、`result.ts` **0
  个单元测试**。
- `lib/auth/session.ts`、`password.ts`、`ratelimit.ts` **0 个单元测试**。
- 迁移运行器 **0 个集成测试**。
- 存储提供者 **0 个测试**。
- **严重等级：** HIGH（业务逻辑 bug 无法被检测到）

### 9.7 Dashboard E2E 零覆盖 — 🔴

- 7
  个路由组（`samples`、`orders`、`customers`、`equipment`、`reagents`、`reports`、`admin/users`）零
  E2E 测试。
- **严重等级：** HIGH（员工工作流回归对 CI 不可见）

---

## 10. 部署 / 运行时

### 10.1 无生产环境 Docker 配置 — ⚠️

- 仅有 `docker-compose.test.yml` 用于 PostgreSQL。无生产环境容器定义。
- **严重等级：** LOW（运维问题）

### 10.2 无 `README.md` — ⚠️

- 无项目 README。新贡献者的上手门槛高。
- **严重等级：** LOW

### 10.3 启动时 `checkDatabase()` — ✅

- **文件：** `main.ts:128`
- 数据库不可达时快速失败。良好。

---

## 汇总：已确认问题 vs. 设计权衡 vs. 非问题

### 已确认的框架问题

| #  | 严重等级  | 发现                                            | 文件                                                |
| -- | --------- | ----------------------------------------------- | --------------------------------------------------- |
| 1  | 🔴 HIGH   | E2E 页面对象选择器不匹配（`.sams-alert-error`） | `tests/pages/LoginPage.ts:15`、`RegisterPage.ts:25` |
| 2  | 🔴 HIGH   | 领域函数零单元测试                              | `lib/domain/*.ts`                                   |
| 3  | 🔴 HIGH   | Dashboard E2E 零覆盖                            | `routes/(dashboard)/*`                              |
| 4  | 🟡 MEDIUM | result/user 领域中的 N+1 查询                   | `lib/domain/result.ts:69-133`、`domain/user.ts:104` |
| 5  | 🟡 MEDIUM | 侧边栏组件重复（约 200 行）                     | `components/Sidebar.tsx`、`PortalSidebar.tsx`       |
| 6  | ⚠️ LOW    | 死代码：`BarcodeLabel.tsx`、`ResultUpload.tsx`  | `components/`、`islands/`                           |
| 7  | ⚠️ LOW    | `authGuard` 已导出但从未使用                    | `lib/auth/middleware.ts:33`                         |
| 8  | ⚠️ LOW    | `formatDate` 在 3 个文件中重复                  | 各路由文件                                          |
| 9  | ⚠️ LOW    | 已弃用的 Playwright API                         | `tests/pages/*.ts`                                  |
| 10 | ⚠️ LOW    | 迁移运行器无回滚                                | `lib/db/migrations/runner.ts`                       |

### 设计权衡（可接受）

| # | 权衡                                | 理由                         |
| - | ----------------------------------- | ---------------------------- |
| 1 | CSP `unsafe-inline`                 | Fresh 2 Island 组件水合所需  |
| 2 | 每个表单使用 `f-client-nav={false}` | 对 POST 表单正确；冗长但安全 |
| 3 | `requirePermission` 抛出 Response   | Fresh 约定；工作正常         |
| 4 | 13 个路由绕过领域层                 | SSR 性能；如保持一致则可接受 |
| 5 | 内存级速率限制器                    | 单实例可用；记录限制即可     |

### 非问题

| # | 声称的问题                  | 实际状态                            |
| - | --------------------------- | ----------------------------------- |
| 1 | `_app.tsx` 中的 `<Partial>` | 正确的 Fresh 2 SPA 模式             |
| 2 | `define.handlers()` 用法    | 所有路由一致且正确                  |
| 3 | 布局文件未导出 `handler`    | 正确 — 布局仅导出 `define.layout()` |
| 4 | `query` 标签模板安全性      | 所有当前调用者使用参数化模板        |
