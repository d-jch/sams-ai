# SAMS 安全审计

**日期：** 2026-06-20 **范围：** 从高级安全工程师视角进行的全量代码安全审查
**审计人：** Claude Code 自动化多视角审查 **此前参考的报告：**
`full-codebase-audit.md`、`routes-audit.md`、`lib-audit.md`、`ui-tests-audit.md`、`code-r1.md`、`api-contract-notes.md`

---

## 概要

SAMS 有坚实的安全基础：全面使用参数化 SQL、PBKDF2 密码哈希、数据库存储的会话配合
HttpOnly/Strict cookie、Fresh CSRF 中间件和结构化
CSP。然而，条码渲染中存在已确认的 XSS
向量、本地存储路径遍历风险、无上限的内存速率限制器以及若干纵深防御缺口。此前报告的两个发现（Portal
cookie 标志、健康检查端点认证）已验证修复。

---

## 1. 认证

### 1.1 密码哈希 — ✅ 已确认安全

- **文件：** `lib/auth/password.ts`
- PBKDF2-SHA256, 100,000 次迭代, 16 字节随机盐, 常量时间比较。
- **结论：** 符合当前行业标准。无需操作。

### 1.2 会话管理 — ✅ 良好，有小缺口

- **文件：** `lib/auth/session.ts`
- 会话存储在数据库中，TTL 为 8 小时。`getSession()` 在单次查询中通过 JOIN 验证
  `expires_at > now()`、`is_active = true` 和 `deleted_at IS NULL`。
- Cookie 标志：`HttpOnly`、`SameSite=Strict`、生产环境
  `Secure`（`lib/auth/middleware.ts:6`、`routes/(auth)/login.tsx`）。
- **缺口：** `cleanExpiredSessions()`（第 63 行）存在但从未被调用。`sessions`
  表无限增长。
  - **严重等级：** LOW（运维问题，非直接安全漏洞）
  - **影响：** 表膨胀，JOIN 查询随时间变慢。
  - **修复：** 在 `main.ts` 中添加 `setInterval` 或使用 pg_cron 任务。
  - **验证：** `SELECT COUNT(*) FROM sessions WHERE expires_at < now();`

### 1.3 登录速率限制 — ⚠️ 内存级，单进程

- **文件：** `lib/auth/ratelimit.ts`
- 每个 `ip:username` 键 15 分钟窗口内 10 次尝试。第 15
  行有读取时清理，但条目从未从 Map 中移除。
- **严重等级：** MEDIUM
- **影响：** (a) 持续攻击下内存无限增长。(b)
  负载均衡器后多实例间速率限制不生效。(c) 进程重启后重置。
- **修复：** 添加定期 Map 清理。多实例场景下，迁移到 Redis 或 PostgreSQL。
- **验证：**
  `deno test -A tests/unit/auth-ratelimit.test.ts`（如测试存在）；手动：发送 11
  个请求，验证第 11 个被阻止。

### 1.4 X-Forwarded-For 信任 — ⚠️ 取决于配置

- **文件：** `lib/auth/middleware.ts:12-15`
- `getClientIp()` 直接读取 `X-Forwarded-For`
  头。如果应用直接暴露（未在反向代理后），客户端可伪造 IP 以绕过速率限制。
- **严重等级：** LOW（在反向代理后时可接受；需记录要求）
- **修复：** 添加 `TRUSTED_PROXY` 环境变量或在文档中说明生产环境需要反向代理。

---

## 2. 授权（RBAC）

### 2.1 权限模型 — ✅ 结构合理

- **文件：** `lib/auth/rbac.ts`
- `hasPermission()` 支持精确匹配、`*`（超级管理员）和 `resource:*` 通配符。
- `requirePermission()` 抛出 403 `Response`（Fresh 约定，由 `main.ts:11-51`
  中的错误处理器捕获）。
- **结论：** 正确且简洁。

### 2.2 管理员用户管理 — ✅ 已纠正（此前报告有误）

- **文件：**
  `routes/(dashboard)/admin/users/[id]/index.tsx:26-35`、`routes/(dashboard)/admin/users/new.tsx:14`
- **此前报告声称（routes-audit A4/A5）：** "Admin POST 处理器缺少权限检查 —
  任何能访问 `/admin/users` 的用户都可以删除/更新/恢复用户。"
- **实际代码：** `[id]` POST 处理器对删除意图检查
  `user:delete`，对其他所有意图（切换激活、恢复、更新）检查
  `user:update`。`new.tsx` POST 处理器检查 `user:create`。
- **结论：** 此前报告的 A4/A5 发现**不正确**。权限检查存在且范围正确。无需操作。

### 2.3 Dashboard 路径级 RBAC — ✅ 功能正常，但较脆弱

- **文件：** `routes/(dashboard)/_middleware.ts`
- `canAccessDashboardPath()` 将 URL 前缀映射到所需权限。各页面处理器也调用
  `requirePermission()` 作为纵深防御。
- **风险：** 如果 `lib/auth/access.ts` 中的 `dashboardDestinations`
  配置错误，前缀检查会静默开放访问。各处理器的检查可缓解此风险。
- **结论：** 可接受。建议添加集成测试验证每条路径需要其预期的权限。

### 2.4 Portal 所有权检查 — ✅ 正确

- **文件：** `routes/portal/my-orders/[id].tsx`、`routes/api/v1/portal/` 端点
- 所有 Portal 资源访问都验证
  `customer.user_id = ctx.state.user.id`。所有权失败时返回 404（而非
  403）以防止枚举。
- **结论：** 良好模式。未发现问题。

### 2.5 `sample:own` / `order:own` 权限 — ⚠️ 死代码/误导性

- **文件：** `lib/db/seed.ts`、`010_seed_roles.sql`
- 这些权限字符串被分配给 `customer` 角色，但 `hasPermission()`
  从未将它们解析为所有权检查。Portal 路由使用 `customer_id` 查询代替。
- **严重等级：** LOW（表面/混淆问题，非漏洞）
- **修复：** 从种子数据中移除这些权限，或记录它们是预期中的。

---

## 3. 会话 Cookie

### 3.1 Cookie 标志 — ✅ 已修复（此前不一致）

- **已验证修复（code-r1.md）：** Portal 中间件现在设置 `SameSite=Strict` 和条件
  `Secure` 标志，与 Dashboard 中间件和登出处理器一致。
- **已验证文件：**
  `routes/portal/_middleware.ts`、`routes/(dashboard)/_middleware.ts`
- **验证：** `deno test -A tests/unit/middleware-audit.test.ts`（6 个测试通过）

### 3.2 会话清除的 Cookie 一致性 — ✅ 所有位置使用完整标志

- 登录（`routes/(auth)/login.tsx`）、登出（`routes/(auth)/logout.tsx`）、Dashboard
  中间件、Portal 中间件和 `lib/auth/middleware.ts` 均使用一致的
  `HttpOnly; SameSite=Strict; Max-Age=0; (Secure)` 模式。

---

## 4. CSRF 防护

### 4.1 Fresh CSRF 中间件 — ✅ 已启用

- **文件：** `main.ts:94-98`
- `csrf({ origin: csrfOriginsForEnv() })` 注册为全局中间件。
- 生产环境要求 `CSRF_ORIGINS` 环境变量；开发环境允许 localhost:5173/5174/8000。
- **文件：** `lib/http/security.ts:7-23`
- **结论：** 配置正确。所有 POST/PUT/DELETE 请求均经过验证。

### 4.2 生产环境 CSRF 来源验证 — ✅ 快速失败

- `csrfOriginsForEnv()` 在生产环境 `CSRF_ORIGINS` 为空时抛出异常。这防止了在没有
  CSRF 保护的情况下运行。
- **验证：** `deno test -A tests/unit/fresh-security.test.ts`

---

## 5. 内容安全策略（CSP）

### 5.1 CSP 指令 — ✅ 良好，有已知权衡

- **文件：** `lib/http/security.ts:25-37`
- 指令：`default-src 'self'`、`script-src 'self' 'unsafe-inline'`、`style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`、`frame-ancestors 'none'`、`object-src 'none'`、`base-uri 'self'`。
- **权衡：** 脚本使用 `'unsafe-inline'` 是 Fresh 2 Island
  组件水合所需的。这削弱了 XSS 防护，但是框架限制。
- **权衡：** 样式使用 `'unsafe-inline'` 是 Tailwind/DaisyUI 动态样式所需的。
- **结论：** 已记录的权衡。除非 Fresh 2 支持 nonce，否则无需操作。

---

## 6. XSS — 已确认的向量

### 6.1 🔴 HIGH：`BarcodePrint.tsx` — `document.write` 使用未清理的 SVG

- **文件：** `islands/BarcodePrint.tsx:37-53`
- `handlePrint()` 函数调用 `renderBarcodeSVG()` 返回 SVG
  字符串，然后通过模板字面量插值到 HTML 中，并用 `document.write()`
  写入弹出窗口。
- **根本原因：** `lib/barcode.ts:190-196` — `displayText`（包含
  `suffix`/样本名称）被直接插值到 SVG XML 中，未进行转义：
  ```typescript
  const displayText = suffix ? `${text} · ${suffix}` : text;
  // ...
  `<text ...>${displayText}</text>`;
  ```
- 如果 `sampleName` 包含 `<script>` 或 `"><img onerror=...>`，SVG/HTML
  将被破坏，脚本在弹出窗口的源中执行。
- **严重等级：** HIGH — 弹出窗口与主应用共享同一源。
- **影响：** 能控制样本名称的攻击者（例如通过 Portal
  订单创建）可以在打印该条码的任何员工用户的上下文中执行 JavaScript。
- **修复：** 在 SVG 插值前对 `displayText` 进行 XML
  特殊字符转义（`<`、`>`、`&`、`"`、`'`）。用 DOM
  API（`createElement`/`textContent`）替换 `document.write()`。
- **验证：** 创建名称为 `<img src=x onerror=alert(1)>`
  的样本，打印其条码，验证不会弹出 alert。

### 6.2 🟡 MEDIUM：`barcode.ts` SVG XML 注入

- **文件：** `lib/barcode.ts:190-196`
- 即使在 `document.write` 上下文之外，`renderBarcodeSVG()` 返回的 SVG 字符串在
  `text` 或 `suffix` 包含 XML 特殊字符时也是格式错误的。
- **严重等级：** MEDIUM（影响 `renderBarcodeSVG()` 的任何消费方）
- **修复：** 添加 `escapeXml()` 辅助函数并应用于 `displayText`：
  ```typescript
  function escapeXml(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }
  ```

---

## 7. 文件上传/下载

### 7.1 上传大小限制 — ✅ 已强制执行

- **文件：** `routes/api/v1/orders/[orderId]/results/upload.ts:6,34`
- `MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024`（50 MB）。处理前检查。
- **结论：** 全量代码审计中"路由层无文件大小限制"的发现**不正确** — 限制已存在。

### 7.2 文件类型验证 — ⚠️ 仅在领域层

- **文件：** `lib/domain/result.ts` — `ALLOWED_FILE_KINDS` 设置
- 上传处理器检查表单数据中的
  `fileKind`，但未在路由层验证白名单。领域层负责验证。
- **严重等级：** LOW（纵深防御缺口）
- **修复：** 在上传处理器中调用 `uploadResultFile()` 之前添加
  `ALLOWED_FILE_KINDS` 检查。

### 7.3 MIME 类型未验证 — ⚠️

- **文件：** `routes/api/v1/orders/[orderId]/results/upload.ts:64`
- `mimeType: file.type || "application/octet-stream"` —
  接受浏览器发送的任何值。无服务端 MIME 探测或与 `fileKind` 的交叉验证。
- **严重等级：** LOW

### 7.4 本地存储路径遍历 — 🟡 MEDIUM

- **文件：** `lib/storage/local.ts:18`
- `join(this.baseDir, key)` 不能阻止 key 中的 `../`。如果 `key`
  包含路径遍历序列，文件可能在 `baseDir` 外被读写。
- **缓解因素：** `lib/storage/mod.ts` 中的 `buildStorageKey()` 从 UUID
  生成键，因此当前调用点是安全的。但 `LocalStorageProvider` 本身对任意键不安全。
- **严重等级：** MEDIUM（潜在风险 — 由于键生成目前安全，但 provider
  契约未强制执行）
- **修复：** 添加路径解析检查：
  ```typescript
  const resolved = resolve(filePath);
  if (!resolved.startsWith(resolve(this.baseDir))) {
    throw new Error("Path traversal detected");
  }
  ```
- **验证：** 使用 key `../../../etc/passwd` 的单元测试。

### 7.5 S3 上传在内存中缓冲整个文件 — ⚠️

- **文件：** `lib/storage/s3.ts` — `collectStream` 将整个上传读入 `Uint8Array`。
- **严重等级：** LOW-MEDIUM（大文件内存压力，受 50MB 限制缓解）

### 7.6 软删除不移除存储对象 — ⚠️

- **文件：** `lib/domain/result.ts` — `softDeleteResultFile` 设置 `deleted_at`
  但不从存储中删除。`purgeDeletedResults()` 必须手动运行。
- **严重等级：** LOW（运维问题；"已删除"文件仍可通过存储键访问）

---

## 8. SQL 安全

### 8.1 标签模板参数化 — ✅ 安全

- **文件：** `lib/db/query.ts:6-21`
- 所有领域函数使用 `` query`...${param}` `` 生成参数化 `$1, $2, ...`
  查询。无用户输入的字符串插值到 SQL 中。

### 8.2 动态 WHERE/ORDER BY — ✅ 白名单

- **文件：**
  `lib/domain/sample.ts:136-143`、`lib/domain/customer.ts:46-63`、`lib/domain/order.ts:299-324`
- 排序字段通过 `ALLOWED_SORT` 映射白名单；排序方向为二元 `ASC/DESC`。

### 8.3 `query` 接受原始字符串 — ⚠️ 设计风险

- **文件：** `lib/db/query.ts:7-8`
- 当 `strings` 是普通字符串（非模板字面量数组）时，会直接作为 SQL
  传递。当前调用者使用 `$N` 占位符，但没有编译时强制。
- **严重等级：** LOW（当前安全，对未来贡献者有风险）
- **修复：** 添加运行时断言或在开发环境拒绝原始字符串的重载。

### 8.4 `getUserById` 条件片段 — ⚠️ 语义问题

- **文件：** `lib/domain/user.ts:121-123`
- 将 `query` 调用结果（返回 `T[]`）作为 SQL
  片段嵌入到另一个标签模板中。因为内部调用返回空所以能工作，但语义上是错误的。
- **严重等级：** LOW（当前功能正常，但脆弱）

---

## 9. 审计日志

### 9.1 审计追踪 — ✅ 存在

- **文件：** `lib/audit.ts` — `logAudit()` 向 `audit_log` 表插入记录。
- 覆盖范围：CREATE、UPDATE、DELETE、LOGIN、LOGIN_FAILED、STATUS_CHANGE、CUSTODY_EVENT、QC_RECORDED、UPLOAD_RESULT、DELETE_RESULT、ENABLE、DISABLE、RESTORE。

### 9.2 审计路径不一致 — ⚠️

- **文件：** `lib/domain/sample.ts:322-334, 365-380`
- `transitionSampleStatus` 和 `recordCustodyEvent` 直接通过原始 SQL 插入
  `audit_log`，绕过了 `logAudit()`。
- **严重等级：** LOW（当前功能正常，维护风险）
- **修复：** 重构为使用 `lib/audit.ts` 中的 `logAudit()`。

### 9.3 `audit_log` 无限增长 — ⚠️

- 无分区、归档或 TTL。将无限增长。
- **严重等级：** LOW（运维问题）

---

## 10. 错误信息泄露

### 10.1 返回原始错误信息给客户端 — ⚠️

- **文件：** 各个路由处理器
- 部分 catch 块直接返回 `(err as Error).message`（如
  `routes/(dashboard)/admin/users/[id]/index.tsx:73`、`routes/(dashboard)/admin/users/new.tsx:41`）。
- 可能泄露表名、SQL 语法、文件路径。
- **严重等级：** LOW-MEDIUM
- **修复：** 在服务端记录完整错误，返回通用的用户友好信息。

### 10.2 全局错误处理器 — ✅ 对 API 安全

- **文件：** `main.ts:11-51`
- API 错误处理器返回
  `{ error: { code, message, requestId } }`。对于意外错误，返回通用的"Internal
  server error"。良好。
- UI 错误处理器返回 `AppError` 消息，但对意外错误返回通用信息。

---

## 11. 健康检查端点

### 11.1 认证绕过 — ✅ 已修复

- **已验证修复（code-r1.md）：** `routes/api/v1/_middleware.ts` 现在精确跳过
  `/api/v1/health` 路径的认证。仅返回 `{ status: "ok", timestamp }`。
- **验证：** `deno test -A tests/unit/middleware-audit.test.ts`

---

## 12. 生产配置

### 12.1 必需的环境变量

| 变量                  | 必需 | 缺失风险                                      |
| --------------------- | ---- | --------------------------------------------- |
| `DATABASE_URL`        | 是   | 应用启动失败（`main.ts:128` 快速失败）        |
| `CSRF_ORIGINS`        | 生产 | 应用启动时抛异常（`lib/http/security.ts:19`） |
| `DENO_ENV=production` | 生产 | Cookie 缺少 `Secure` 标志，使用开发 CSRF 来源 |

### 12.2 缺失的生产加固

- 无 `README.md` 部署说明。
- 无生产 Docker 配置（仅有 `docker-compose.test.yml` 用于 PostgreSQL）。
- 无与编排器的健康检查集成（端点存在但无存活/就绪探针连接）。
- 无 HTTPS 重定向中间件。
- CSP 之外无 `helmet` 风格的安全头（无
  `X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy` — 虽然 CSP 中的
  `frame-ancestors 'none'` 覆盖了点击劫持）。

---

## 汇总：已确认问题 vs. 已修复 vs. 不确定

### 已确认问题（需采取行动）

| # | 严重等级  | 发现                                          | 文件                                                |
| - | --------- | --------------------------------------------- | --------------------------------------------------- |
| 1 | 🔴 HIGH   | 通过 `document.write` + 未清理 SVG 实现的 XSS | `islands/BarcodePrint.tsx:37`、`lib/barcode.ts:190` |
| 2 | 🟡 MEDIUM | `renderBarcodeSVG` 中的 SVG XML 注入          | `lib/barcode.ts:190-196`                            |
| 3 | 🟡 MEDIUM | 本地存储路径遍历（潜在）                      | `lib/storage/local.ts:18`                           |
| 4 | 🟡 MEDIUM | 内存速率限制器（无上限、单进程）              | `lib/auth/ratelimit.ts`                             |
| 5 | ⚠️ LOW    | 会话清理从未调度                              | `lib/auth/session.ts:63`                            |
| 6 | ⚠️ LOW    | `sample:own`/`order:own` 权限为死代码/误导性  | `lib/db/seed.ts`、`010_seed_roles.sql`              |
| 7 | ⚠️ LOW    | 返回原始错误信息给客户端                      | 各处理器                                            |
| 8 | ⚠️ LOW    | 审计日志直接 SQL 绕过 `logAudit()`            | `lib/domain/sample.ts:322,365`                      |
| 9 | ⚠️ LOW    | `query()` 接受原始字符串（设计风险）          | `lib/db/query.ts:7-8`                               |

### 已修复

| # | 发现                                                         | 修复参考          |
| - | ------------------------------------------------------------ | ----------------- |
| 1 | Portal 中间件清除 cookie 时缺少 `SameSite=Strict` + `Secure` | `code-r1.md` (A2) |
| 2 | 健康检查端点在认证之后                                       | `code-r1.md` (E8) |

### 此前误报（非问题）

| # | 声称的发现                                          | 实际状态                                           |
| - | --------------------------------------------------- | -------------------------------------------------- |
| 1 | Admin POST 处理器缺少权限检查（routes-audit A4/A5） | **不正确** — 检查存在于第 26-35 行和第 14 行       |
| 2 | 路由层无文件大小限制（full-codebase-audit 9.2）     | **不正确** — `upload.ts:6,34` 存在 50MB 限制       |
| 3 | 无分页输入验证（routes-audit E2）                   | **部分不正确** — `paginateParams()` 限制在 [1,100] |

### 不确定 / 取决于配置

| # | 发现                 | 条件                             |
| - | -------------------- | -------------------------------- |
| 1 | X-Forwarded-For 伪造 | 仅在应用未在反向代理后直接暴露时 |
| 2 | S3 内存缓冲          | 仅在使用 S3 存储 + 大文件时相关  |
| 3 | CSP `unsafe-inline`  | Fresh 2 需要；如记录在案则可接受 |
