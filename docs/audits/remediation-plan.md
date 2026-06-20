# SAMS 修复计划

**日期：** 2026-06-20 **来源：**
`security-audit.md`、`fresh-deno-framework-audit.md`、`full-codebase-audit.md`、`routes-audit.md`、`lib-audit.md`、`ui-tests-audit.md`、`code-r1.md`
**范围：** 经过优先级排序和去重的发现，附实施指导

---

## 优先级定义

| 优先级 | 定义                                       | 时间线   |
| ------ | ------------------------------------------ | -------- |
| **P0** | 安全漏洞或阻塞性测试失败                   | 立即修复 |
| **P1** | 纵深防御缺口、重大质量风险或高成本测试缺口 | 本次迭代 |
| **P2** | 代码质量、重复、性能或中等优先级测试缺口   | 下次迭代 |
| **P3** | 外观、低风险或愿景性改进                   | 待办列表 |

---

## P0 — 立即修复

### P0-1. BarcodePrint 中通过 `document.write` + 未清理 SVG 实现的 XSS

- **领域：** Island 组件 / 条码渲染
- **文件：** `islands/BarcodePrint.tsx:37-53`、`lib/barcode.ts:190-196`
- **类型：** 代码变更
- **发现：** `renderBarcodeSVG()` 将 `displayText`（包含样本名称）插值到 SVG XML
  中，未进行转义。`BarcodePrint` 通过 `document.write()` 将此 SVG
  写入弹出窗口。攻击者控制的样本名称可以注入脚本。
- **修复：** (a) 在 `lib/barcode.ts` 中添加 `escapeXml()` 并应用于
  `displayText`。(b) 用 DOM API（`createElement`/`textContent`）替换
  `BarcodePrint.tsx` 中的 `document.write()`。
- **需添加的测试：** `escapeXml()` 的单元测试，包含 `<script>`、`&`、`"`。E2E
  测试：创建名称包含特殊字符的样本，打印条码，验证无 XSS。
- **风险：** 低（防御性变更，正常输入无行为变化）
- **依赖：** 无
- **验证：** `deno test -A tests/unit/barcode.test.ts`；手动打印测试

### P0-2. 修复 E2E 页面对象选择器

- **领域：** 测试 / E2E
- **文件：** `tests/pages/LoginPage.ts:15`、`tests/pages/RegisterPage.ts:25`
- **类型：** 测试变更
- **发现：** `.sams-alert-error` 选择器与渲染的
  HTML（`.alert.alert-error`）不匹配。3 个以上 E2E 测试必定失败。
- **修复：** 将 `page.locator(".sams-alert-error")` 改为
  `page.locator(".alert.alert-error")`。
- **需运行的测试：** `deno task e2e` — 登录和注册测试应通过。
- **风险：** 无（仅测试变更）
- **依赖：** 无

---

## P1 — 本次迭代

### P1-1. 添加本地存储路径遍历防护

- **领域：** 存储
- **文件：** `lib/storage/local.ts`
- **类型：** 代码变更
- **发现：** `join(this.baseDir, key)` 不能阻止 `../` 遍历。目前安全是因为
  `buildStorageKey()` 生成基于 UUID 的键，但提供者契约未强制执行。
- **修复：** 在 `upload()`、`download()`、`delete()` 中：解析路径并验证其以
  `resolve(this.baseDir)` 开头。
- **需添加的测试：** 使用恶意键 `../../../etc/passwd` 的单元测试。
- **风险：** 低（防御性，对有效键无行为变化）
- **依赖：** 无

### P1-2. 添加领域函数单元测试（第一阶段）

- **领域：** 测试 / 领域
- **文件：** `tests/unit/domain/`（新目录）
- **类型：** 测试变更
- **发现：** `customer.ts`、`order.ts`、`sample.ts`、`user.ts`、`result.ts`
  零单元测试。业务逻辑 bug 无法被检测到。
- **修复：** 创建 `tests/unit/domain/`，使用模拟 DB 层。从以下开始：
  - `sample.test.ts` — 状态转换（有效 + 无效）、条码查找
  - `order.test.ts` — 状态转换、Portal 验证
  - `customer.test.ts` — CRUD、代码生成
- **需添加的测试：** 约 20 个单元测试（见 `test-coverage-plan.md` 第一阶段）
- **风险：** 无（增量添加）
- **依赖：** DB 模拟辅助工具（`tests/helpers/db-mock.ts`）

### P1-3. 自动化会话清理

- **领域：** 认证 / 运维
- **文件：** `main.ts` 或新的清理路由
- **类型：** 代码变更
- **发现：** `cleanExpiredSessions()` 存在但从未被调用。sessions 表无限增长。
- **修复：** 在 `main.ts` 中 `checkDatabase()` 之后添加
  `setInterval(() => cleanExpiredSessions(), 60 * 60 * 1000)`。或创建可调用的清理端点。
- **需添加的测试：** 集成测试：创建过期会话，运行清理，验证已删除。
- **风险：** 低（后台清理，无用户可见变更）
- **依赖：** 无

### P1-4. 修复 Result/User 领域中的 N+1 查询

- **领域：** 领域 / 性能
- **文件：** `lib/domain/result.ts:69-133`、`lib/domain/user.ts:104-112`
- **类型：** 代码变更
- **发现：** `getReactionsByOrderItemId` 和 `getResultsByOrderId` 逐个获取
  result_files。`listUsers` 在循环中逐个获取用户角色。
- **修复：** 使用 JOIN 或 `WHERE id = ANY($1)` 批量获取。
- **需添加的测试：** 集成测试验证新查询结果一致。
- **风险：** 中等（查询变更，需验证正确性）
- **依赖：** 无

### P1-5. 添加 Dashboard E2E 测试（第一阶段）

- **领域：** 测试 / E2E
- **文件：** `tests/e2e/dashboard/`（新目录）
- **类型：** 测试变更
- **发现：** 7 个 Dashboard 路由组零 E2E 覆盖。
- **修复：** 从以下开始：
  - `sample-crud.spec.ts` — 列表、创建、编辑样本
  - `order-management.spec.ts` — 列表、查看、退回订单
  - `customer-crud.spec.ts` — 列表、创建客户
- **需添加的测试：** 约 13 个 E2E 测试
- **风险：** 无（增量添加）
- **依赖：** 页面对象（`SampleListPage`、`OrderListPage`、`CustomerListPage`）

### P1-6. 清理返回给客户端的错误信息

- **领域：** 错误处理
- **文件：**
  `routes/(dashboard)/admin/users/[id]/index.tsx:73`、`routes/(dashboard)/admin/users/new.tsx:41`
  及其他 catch 块
- **类型：** 代码变更
- **发现：** 部分处理器直接返回 `(err as Error).message`，可能泄露表名、SQL
  语法、文件路径。
- **修复：**
  在服务端记录完整错误，返回通用的用户友好信息（如"操作失败，请重试"）。
- **需添加的测试：** 触发约束违反的集成测试，验证返回通用信息。
- **风险：** 低（仅用户可见信息变更）
- **依赖：** 无

---

## P2 — 下次迭代

### P2-1. 提取共享侧边栏组件

- **领域：** UI / 组件
- **文件：** `components/Sidebar.tsx`、`components/PortalSidebar.tsx`
- **类型：** 代码变更
- **发现：** 约 80% 结构重复（约 200 行）。
- **修复：** 提取 `<AppSidebar navItems={...} subtitle={...} variant={...}>`。
- **需添加的测试：** 视觉回归或手动验证。
- **风险：** 中等（UI 重构，需验证两个布局渲染正确）
- **依赖：** 无

### P2-2. 提取共享工具函数

- **领域：** 代码质量
- **文件：** 新建 `lib/format.ts`、`lib/zip.ts`、`lib/code-gen.ts`
- **类型：** 代码变更
- **发现：** `formatDate` 重复 3 次，ZIP/CRC32 代码重复 2 次，代码生成模式重复 3
  次。
- **修复：** 提取到共享模块。更新所有导入位置。
- **需添加的测试：** 提取函数的单元测试。
- **风险：** 低（纯重构，无行为变化）
- **依赖：** 无

### P2-3. 标准化审计日志

- **领域：** 领域 / 审计
- **文件：** `lib/domain/sample.ts:322-334, 365-380`
- **类型：** 代码变更
- **发现：** `transitionSampleStatus` 和 `recordCustodyEvent` 直接插入
  `audit_log`，绕过了 `logAudit()`。
- **修复：** 重构为使用 `lib/audit.ts` 中的 `logAudit()`。
- **需添加的测试：** 集成测试验证状态转换后的审计条目。
- **风险：** 低（功能等价）
- **依赖：** 无

### P2-4. 在路由层添加文件类型验证

- **领域：** 上传安全
- **文件：** `routes/api/v1/orders/[orderId]/results/upload.ts`
- **类型：** 代码变更
- **发现：** `ALLOWED_FILE_KINDS` 仅在领域层验证，未在路由层验证。
- **修复：** 在处理器中调用 `uploadResultFile()` 之前添加白名单检查。
- **需添加的测试：** 使用无效 `fileKind` 的 API 测试，验证返回 400。
- **风险：** 低（纵深防御）
- **依赖：** 无

### P2-5. 移除死代码

- **领域：** 代码质量
- **文件：** `components/BarcodeLabel.tsx`、`islands/ResultUpload.tsx`
- **类型：** 代码变更
- **发现：** 两个文件均未被任何路由导入。
- **修复：** 删除两个文件。
- **需运行的测试：** `deno task check` — 验证无破坏。
- **风险：** 无（死代码移除）
- **依赖：** 无

### P2-6. 接入或移除 `authGuard` 导出

- **领域：** 认证 / 代码质量
- **文件：** `lib/auth/middleware.ts:33-54`
- **类型：** 代码变更
- **发现：** `authGuard` 已定义但从未被导入。Dashboard 和 Portal
  中间件内联重复了该逻辑。
- **修复：** (a) 在两个中间件文件中导入并使用 `authGuard`，或 (b) 移除导出。
- **风险：** 低
- **依赖：** 无

### P2-7. 添加 RBAC 集成测试

- **领域：** 测试 / 安全
- **文件：** `tests/integration/`（新建）
- **类型：** 测试变更
- **发现：** 没有测试验证权限检查在路由级别实际阻止了未授权访问。
- **修复：** 添加集成测试：
  - Admin 用户 CRUD：验证无 `user:create/update/delete` 权限的用户返回 403
  - Portal 所有权：验证用户 A 无法访问用户 B 的订单
  - Dashboard 路径访问：验证每个角色只能看到允许的页面
- **需添加的测试：** 约 8 个集成测试
- **风险：** 无（增量添加）
- **依赖：** 无

### P2-8. 修复 `getUserById` 条件片段

- **领域：** 领域 / SQL
- **文件：** `lib/domain/user.ts:121-123`
- **类型：** 代码变更
- **发现：** 将 `query` 调用结果（返回 `T[]`）作为 SQL
  片段嵌入到另一个标签模板中。能工作但语义上是错误的。
- **修复：** 对条件片段使用原始 SQL 字符串插值：
  ```typescript
  ${includeDeleted ? sql`` : sql`AND deleted_at IS NULL`}
  ```
  其中 `sql` 是片段感知的辅助函数，或重构查询。
- **风险：** 低（行为相同，代码更清晰）
- **依赖：** 无

---

## P3 — 待办列表

### P3-1. 添加 `audit_log` 分区

- **领域：** 数据库 / 运维
- **文件：** 新迁移
- **类型：** 配置变更 / 迁移
- **发现：** `audit_log` 无限增长，无归档。
- **修复：** 添加按月分区或归档任务。
- **风险：** 中等（Schema 变更）

### P3-2. 实现或删除 `customer_contacts` 表

- **领域：** 数据库 / 领域
- **文件：** `lib/db/migrations/002_create_customers.sql`
- **类型：** 代码变更或迁移
- **发现：** 表存在但应用将联系信息存储在 `customers` 表上。
- **修复：** 需要决策 — 实现完善的联系人管理或删除表。

### P3-3. 标准化各 Island 组件的 Signal vs. useState

- **领域：** UI / 代码质量
- **文件：** 所有 Island 组件
- **类型：** 代码变更
- **发现：** `BarcodeScanner` 使用 `useSignal`；其他所有使用 `useState`。
- **修复：** 选择一种模式并迁移。

### P3-4. 用可访问的模态框替换 `confirm()`/`alert()`

- **领域：** UI / 可访问性
- **文件：** `islands/OrderDeleteButton.tsx`、`islands/OrderReturnButton.tsx`
- **类型：** 代码变更
- **发现：** 浏览器原生 `confirm()`/`alert()` 不可访问。
- **修复：** 使用带焦点陷阱和 ARIA 的 DaisyUI 模态框组件。

### P3-5. 为 Island 组件添加 ARIA 属性

- **领域：** UI / 可访问性
- **文件：** `islands/BarcodeScanner.tsx`、`islands/BarcodePrint.tsx`
- **类型：** 代码变更
- **发现：** 交互元素缺少标签和 ARIA。

### P3-6. 创建 `README.md`

- **领域：** 文档
- **文件：** `README.md`（新建）
- **类型：** 文档变更
- **发现：** 无项目 README。

### P3-7. 添加生产环境 Docker 配置

- **领域：** 部署
- **文件：** `Dockerfile`、`docker-compose.yml`（新建）
- **类型：** 配置变更
- **发现：** 仅有测试 Docker 配置。

### P3-8. 记录 `sample:own`/`order:own` 权限

- **领域：** 认证 / 文档
- **文件：** `lib/db/seed.ts`、`010_seed_roles.sql`
- **类型：** 文档变更或代码变更
- **发现：** 权限字符串已分配给 customer 角色但从未被强制执行。
- **修复：** 要么记录为愿景性的，要么移除。

---

## 推荐的前 5 个实施任务

这些任务小型、安全且高影响。可以按顺序完成，彼此无依赖。

| #     | 任务                                  | 领域 | 工作量  | 影响                    |
| ----- | ------------------------------------- | ---- | ------- | ----------------------- |
| **1** | P0-2：修复 E2E 页面对象选择器         | 测试 | 5 分钟  | 解除 3+ 个 E2E 测试阻塞 |
| **2** | P0-1：转义 `barcode.ts` 中的 SVG 文本 | 安全 | 30 分钟 | 修复已确认的 XSS        |
| **3** | P1-1：为本地存储添加路径遍历防护      | 安全 | 20 分钟 | 关闭潜在路径遍历        |
| **4** | P1-3：添加会话清理定时任务            | 运维 | 10 分钟 | 防止表膨胀              |
| **5** | P2-5：删除死代码文件                  | 质量 | 5 分钟  | 减少混淆                |

**总估计工作量：** 约 70 分钟 **综合影响：** 修复 1 个已确认 XSS、1
个潜在路径遍历、解除 E2E 测试阻塞、防止会话表膨胀、移除死代码。

---

## 实施依赖

```
P0-1（XSS 修复）──────────────────────────────────┐
P0-2（E2E 选择器）────────────────────────────────┤
P1-1（路径遍历）──────────────────────────────────┤
P1-3（会话清理）──────────────────────────────────┤ 全部独立
P1-2（领域单元测试）← 需要 db-mock 辅助工具 ──────┤
P1-4（N+1 查询）──────────────────────────────────┤
P1-5（Dashboard E2E）← 需要页面对象 ─────────────┤
P1-6（错误信息清理）──────────────────────────────┤
P2-1（侧边栏合并）────────────────────────────────┤
P2-2（提取工具函数）──────────────────────────────┘
```

所有 P0 和 P1 项目都是独立的，可以并行处理。P2-1 和 P2-2 彼此独立，但在 P1-5
之后完成效果更好（Dashboard E2E 为 UI 重构提供回归安全保障）。
