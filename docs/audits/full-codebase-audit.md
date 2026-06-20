# SAMS 全量代码审计

**日期：** 2026-06-19 **范围：** 全部 154 个项目文件（只读，无代码修改）
**审计人：** Claude Code 自动化审计

---

## 1. 项目概览

**SAMS**（Sample and Order Management System，样本与订单管理系统）—— 基于 Fresh
2.x + Deno + PostgreSQL 18 构建的测序实验室管理系统。应用服务两类用户：

- **员工仪表盘** (`/(dashboard)/*`) ——
  实验室技术员、经理、销售人员、管理员，管理样本、订单、客户、设备、试剂和报告。
- **客户 Portal** (`/portal/*`) —— 外部客户提交 Sanger
  测序订单、跟踪状态、下载结果。

### 技术栈

| 层级     | 技术                                     |
| -------- | ---------------------------------------- |
| 运行时   | Deno（最新版）                           |
| 框架     | Fresh 2.x (`jsr:@fresh/core@^2.3.3`)     |
| UI       | Preact + DaisyUI 5 + Tailwind CSS 4      |
| 数据库   | PostgreSQL 18 (`@db/postgres`)           |
| 认证     | 自定义 PBKDF2 会话（8 小时 TTL）         |
| 存储     | 本地文件系统或 S3 (`@aws-sdk/client-s3`) |
| E2E 测试 | Playwright (`@playwright/test`)          |
| 构建     | Vite 7 (`@fresh/plugin-vite`)            |

### 文件清单

| 目录          | 文件数 | 用途                                                  |
| ------------- | ------ | ----------------------------------------------------- |
| `routes/`     | 35     | 页面路由 + API 端点                                   |
| `islands/`    | 9      | 交互式客户端 Preact 组件                              |
| `components/` | 4      | 服务端渲染的 Preact 组件                              |
| `lib/`        | 19     | 领域逻辑、认证、数据库、存储、工具函数                |
| `tests/`      | 11     | 单元测试、集成测试、E2E 测试                          |
| `static/`     | 12     | Favicon、图片、theme-init.js                          |
| `docs/`       | 8      | 设计规范、计划、审计                                  |
| 配置文件      | 7      | deno.json、vite.config.ts、playwright、docker-compose |

---

## 2. 架构审计

### 2.1 路由（Route）结构

```
routes/
├── _app.tsx                    # 根 HTML 外壳（zh-CN, DaisyUI 暗色主题）
├── index.tsx                   # 根据认证状态重定向到 /login 或首页
├── (auth)/
│   ├── login.tsx               # 登录页面（POST 处理认证）
│   ├── register.tsx            # 客户自助注册
│   └── logout.tsx              # 销毁会话
├── (dashboard)/
│   ├── _middleware.ts           # 认证守卫 + RBAC 路径检查
│   ├── _layout.tsx             # 侧边栏布局
│   ├── samples/                # CRUD + 条码扫描 + 流转链
│   ├── orders/                 # CRUD + 状态流转
│   ├── customers/              # CRUD
│   ├── admin/users/            # 用户管理（仅管理员）
│   ├── equipment/index.tsx     # 占位页面
│   ├── reagents/index.tsx      # 占位页面
│   └── reports/index.tsx       # 占位页面
├── portal/
│   ├── _middleware.ts           # 认证守卫（customer 角色）
│   ├── _layout.tsx             # Portal 侧边栏布局
│   ├── index.tsx               # 重定向到 /portal/my-orders
│   ├── profile.tsx             # 客户资料编辑
│   └── my-orders/              # 订单列表、新建、详情
└── api/v1/
    ├── _middleware.ts           # apiAuth 中间件
    ├── health.ts               # 健康检查
    ├── customers/              # REST CRUD
    ├── orders/                 # REST CRUD + 退回 + 上传结果
    ├── samples/                # REST CRUD + 条码查询
    ├── results/                # 下载 + 删除
    └── portal/                 # Portal 专属 API（基于所有权）
```

**评估：** 员工仪表盘和客户 Portal
分离清晰。每个路由组都有独立的中间件和布局。API 路由在 `/api/v1/` 下做了版本化。

### 2.2 数据流

```
浏览器 → Fresh 中间件（认证） → 路由处理器 → 领域函数 → DB 查询 → PostgreSQL
                                              ↓
                                    Island 组件（客户端交互）
                                              ↓
                                    API fetch → 路由处理器 → 领域层 → DB
```

**评估：** 标准的 Fresh 2 架构。服务端渲染配合 Island 组件实现交互。无 WebSocket
或实时功能。

### 2.3 认证流程

1. `POST /login` — 通过 `verifyPassword`（PBKDF2）验证凭据
2. 在 `sessions` 表中创建会话（8 小时 TTL）
3. 设置 `sams_session` cookie（HttpOnly, SameSite=Strict, 生产环境 Secure）
4. Dashboard 中间件读取 cookie → `getSession()` → 填充 `ctx.state.user`
5. Portal 中间件相同模式，但强制要求 `portal:read` 权限

**评估：** 基于会话的认证机制扎实。登录有速率限制（10 次尝试 / 15
分钟窗口）。登录成功/失败均有审计日志。

### 2.4 授权模型

- **RBAC** 通过 `roles` 表实现，使用 JSONB `permissions` 数组
- 7
  个预定义角色：admin、lab_manager、technician、sales、analyst、viewer、customer
- 权限格式：`resource:action`（如 `sample:read`、`order:update`）
- 通配符：`*`（全部）、`resource:*`（资源的所有操作）
- Portal 用户：`portal:read`、`sample:own`、`order:own`

**评估：** RBAC 结构合理。`hasPermission` 函数支持通配符。Dashboard 中间件通过
`canAccessDashboardPath` 检查路径级访问权限。

---

## 3. 数据库 Schema 审计

### 3.1 表结构（共 15 张表）

| 表名                  | 主键      | 记录内容              |
| --------------------- | --------- | --------------------- |
| users                 | UUID      | 用户账号              |
| roles                 | UUID      | RBAC 角色（7 个种子） |
| user_roles            | 复合主键  | 用户-角色分配         |
| sessions              | UUID      | 认证会话              |
| customers             | UUID      | 客户组织              |
| customer_contacts     | UUID      | 每个客户的联系人      |
| orders                | UUID      | 服务订单              |
| order_items           | UUID      | 订单行项目            |
| sample_types          | SERIAL    | 查找表：8 种类型      |
| storage_locations     | UUID      | 层级存储位置          |
| samples               | UUID      | 核心样本实体          |
| sample_custody_events | BIGSERIAL | 流转链事件            |
| sample_qc_results     | BIGSERIAL | 质控结果              |
| order_item_reactions  | UUID      | Sanger 反应           |
| result_files          | UUID      | 上传的结果文件        |
| audit_log             | BIGSERIAL | 追加式审计日志        |

### 3.2 Schema 质量

**优点：**

- 所有主要实体都有软删除（`deleted_at`）
- 所有表都有审计列（`created_at`、`updated_at`、`created_by`、`updated_by`）
- `updated_at` 由触发器自动维护
- CHECK 约束在数据库层面强制状态枚举
- `WHERE deleted_at IS NULL` 上有部分索引
- JSONB `metadata` 列上有 GIN 索引
- 上传文件有 SHA-256 校验和
- 使用序号生成人类可读的业务编码

**关注点：**

- 没有 `EXCLUDE` 约束来保证并发安全操作
- `audit_log.entity_id` 是 TEXT 类型（在迁移 008 中从 UUID 改为）——
  没有外键完整性
- `audit_log` 没有分区（会无限增长）
- `customer_contacts` 表存在但应用代码中几乎未使用

---

## 4. 安全审计

### 4.1 认证与会话管理

| 项目        | 状态    | 详情                                       |
| ----------- | ------- | ------------------------------------------ |
| 密码哈希    | ✅ 良好 | PBKDF2-SHA256, 100k 次迭代, 16 字节盐      |
| 会话 TTL    | ✅ 良好 | 8 小时，数据库存储                         |
| Cookie 标志 | ✅ 良好 | HttpOnly, SameSite=Strict, 生产环境 Secure |
| 速率限制    | ✅ 良好 | 内存级，10 次尝试 / 15 分钟，按 IP:用户名  |
| 登录审计    | ✅ 良好 | 成功和失败均有记录                         |
| 会话清理    | ⚠️ 手动 | `cleanExpiredSessions()` 存在但无定时任务  |
| CSRF        | ✅ 良好 | Fresh 内置 CSRF 中间件，带来源验证         |
| CSP         | ✅ 良好 | 严格指令，脚本/样式使用 `unsafe-inline`    |

### 4.2 授权

| 项目              | 状态    | 详情                                       |
| ----------------- | ------- | ------------------------------------------ |
| Dashboard RBAC    | ✅ 良好 | 路径级 + 权限级检查                        |
| Portal 所有权检查 | ✅ 良好 | 所有 Portal 查询都过滤 `customer.user_id`  |
| API 认证          | ✅ 良好 | 所有 `/api/v1/*` 路由使用 `apiAuth` 中间件 |
| `user!` 断言      | ⚠️ 风险 | 非空断言假设中间件已先执行                 |

### 4.3 输入验证

| 项目                  | 状态    | 详情                                  |
| --------------------- | ------- | ------------------------------------- |
| SQL 注入              | ✅ 良好 | 所有查询均使用参数化                  |
| 领域验证              | ✅ 良好 | 无效输入抛出 `ValidationError`        |
| 文件上传              | ⚠️ 风险 | 路由层无大小限制                      |
| 分页限制              | ⚠️ 风险 | API 路由中 `parseInt` 无最大值限制    |
| BarcodePrint 中的 XSS | 🔴 高危 | `document.write` 使用未清理的用户输入 |

### 4.4 错误处理

| 项目         | 状态    | 详情                                      |
| ------------ | ------- | ----------------------------------------- |
| API 错误     | ✅ 良好 | 带 requestId 的结构化 JSON                |
| UI 错误      | ✅ 良好 | 纯文本响应                                |
| 错误信息泄露 | ⚠️ 风险 | 部分路由返回原始 `(err as Error).message` |

### 4.5 存储安全

| 项目          | 状态    | 详情                                        |
| ------------- | ------- | ------------------------------------------- |
| 本地存储      | ✅ 良好 | 文件存储在 webroot 外                       |
| S3 预签名 URL | ✅ 良好 | 1 小时过期                                  |
| 文件类型验证  | ⚠️ 部分 | `ALLOWED_FILE_KINDS` 在领域层设置，非路由层 |
| 校验和验证    | ✅ 良好 | 上传时计算 SHA-256                          |

---

## 5. 代码质量审计

### 5.1 TypeScript

- 一致使用 Fresh 2 的 `define.handlers`、`define.page`、`define.middleware`
- 大量使用 `deno-lint-ignore no-explicit-any`（38 处）—— 表明类型安全性存在缺口
- 领域类型在 `lib/domain/types.ts` 中定义良好
- 泛型 `query<T>` 和 `queryOne<T>` 用于类型化的数据库结果

### 5.2 测试覆盖

| 级别     | 文件数   | 覆盖范围                                                   |
| -------- | -------- | ---------------------------------------------------------- |
| 单元测试 | 4 个文件 | auth-access、fresh-security、app-wrapper、sanger-reactions |
| 集成测试 | 1 个文件 | portal-order-flow（草稿→提交→撤销→删除）                   |
| E2E 测试 | 4 个文件 | 登录、登出、注册、sanger-order                             |
| 页面对象 | 2 个文件 | LoginPage、RegisterPage                                    |

**缺口：**

- 领域函数无单元测试（customer、order、sample、result）
- auth/password、auth/session、auth/rbac 无单元测试
- 样本生命周期流转无集成测试
- Dashboard 工作流（员工操作）无 E2E 测试
- 文件上传/下载无测试
- 条码扫描无测试

### 5.3 死代码

| 文件                            | 问题                         |
| ------------------------------- | ---------------------------- |
| `islands/BarcodeScanner.tsx:70` | `_updated` 赋值后从未使用    |
| `components/PortalSidebar.tsx`  | `exact` 属性被引用但从未定义 |

### 5.4 代码重复

- `formatDate()` 函数在 4 个路由文件中重复
- `formatFileSize()` 函数在 2 个文件中重复
- ZIP 构建代码在 `sanger-template.xlsx.ts` 和 `download-all.ts` 之间重复

### 5.5 一致性

- 全程使用中文 UI 文本（符合目标用户群体）
- DaisyUI 组件使用一致
- 各页面的卡片/表格/徽章模式一致
- 使用内联 SVG 图标（无图标库依赖）

---

## 6. 性能审计

### 6.1 数据库

- 连接池大小：20（可通过 `DB_POOL_SIZE` 配置）
- 懒连接（延迟到首次查询时建立）
- 无查询缓存
- 无连接超时配置
- 启动时 `checkDatabase()` 实现快速失败

### 6.2 前端

- Tailwind CSS 4 + Vite（支持 tree-shaking）
- Google Fonts 通过 `<link>` 加载（阻塞渲染）
- Island 组件无懒加载
- `f-client-nav` 实现部分页面导航
- theme-init.js 防止主题闪烁

### 6.3 文件处理

- S3 上传：整个文件加载到内存计算校验和，然后流式传输
- 本地上传：直接流式写入磁盘
- ZIP 下载：所有文件同时加载到内存

---

## 7. 部署与配置

### 7.1 环境变量

| 变量                  | 必需       | 默认值                                         | 用途               |
| --------------------- | ---------- | ---------------------------------------------- | ------------------ |
| `DATABASE_URL`        | 是         | `postgres://postgres:test@localhost:5432/lims` | 数据库连接         |
| `DB_POOL_SIZE`        | 否         | `20`                                           | 连接池大小         |
| `DENO_ENV`            | 否         | `development`                                  | 环境模式           |
| `CSRF_ORIGINS`        | 仅生产     | —                                              | 逗号分隔的允许来源 |
| `STORAGE_DRIVER`      | 否         | `local`                                        | `local` 或 `s3`    |
| `STORAGE_LOCAL_DIR`   | 否         | `./uploads`                                    | 本地上传路径       |
| `S3_*`                | 使用 S3 时 | —                                              | S3 凭据和配置      |
| `SAMS_ADMIN_PASSWORD` | 仅生产     | 随机生成                                       | 管理员种子密码     |

### 7.2 Docker

- `docker-compose.test.yml` — 用于测试的 PostgreSQL 18（端口 55432）
- 无生产环境 Docker 配置

---

## 8. 文档审计

| 文件                                 | 状态    | 内容              |
| ------------------------------------ | ------- | ----------------- |
| CLAUDE.md                            | ✅ 良好 | 架构、命令、约定  |
| AGENTS.md                            | ✅ 良好 | Agent 专属指南    |
| docs/superpowers/                    | ✅ 良好 | 设计规范和计划    |
| docs/cleanup-audit.md                | ✅ 良好 | 此前审计发现      |
| docs/optimization-recommendations.md | ✅ 良好 | 性能优化建议      |
| docs/api-reference.md                | ✅ 良好 | REST API 端点文档 |
| docs/developer-guide.md              | ✅ 良好 | 搭建、架构、模式  |
| docs/e2e-matrix.md                   | ✅ 良好 | 测试覆盖缺口      |
| README.md                            | ❌ 缺失 | 无项目 README     |
| 贡献指南                             | ❌ 缺失 | 无贡献指南        |

---

## 9. 详细发现

### 9.1 BarcodePrint.tsx 中的 XSS 风险

**文件：** `islands/BarcodePrint.tsx:35-50` **严重等级：** HIGH

`BarcodePrint` Island 组件使用 `document.write()` 将条码 SVG
内容注入到弹出窗口。如果条码文本包含 HTML
特殊字符（`<`、`>`、`&`、`"`），注入的内容可能突破预期上下文并执行任意
JavaScript。

**当前代码模式：**

```typescript
const html = `<!DOCTYPE html><html>...${barcodeHTML}...</html>`;
win.document.write(html);
```

**建议修复：** 使用 DOM API（`createElement`/`textContent`）替代
`document.write()`，或确保条码内容在插值前进行 HTML 转义。

### 9.2 路由层无文件大小限制

**文件：** `routes/api/v1/orders/[orderId]/results/upload.ts` **严重等级：**
HIGH

结果文件上传端点接受 multipart 表单数据，但没有显式的文件大小限制。虽然 Fresh
可能有默认的 body parser
限制，但应用本身没有强制执行自己的限制。攻击者可能上传超大文件来耗尽磁盘空间或内存。

**建议修复：** 添加 `MAX_FILE_SIZE` 常量（如 50 MB），在处理前检查 `file.size`。

### 9.3 会话清理未自动化

**文件：** `lib/auth/session.ts:95-109` **严重等级：** MEDIUM

`cleanExpiredSessions()`
函数存在且能正确删除过期会话，但从未被自动调用。随着时间推移，`sessions`
表将无限增长。

**建议修复：** 以下方案任选其一：

1. 在 `main.ts` 中添加 `setInterval()` 每小时运行清理
2. 添加专用清理路由供外部 cron 服务调用
3. 添加 PostgreSQL 触发器或 pg_cron 任务

### 9.4 `user!` 非空断言

**文件：** 多个路由处理器 **严重等级：** MEDIUM

多个路由处理器在中间件填充用户后使用
`ctx.state.user!`（非空断言）。如果中间件被绕过或配置错误，这些将在运行时抛出无用的错误信息。

**建议修复：** 在处理器顶部添加守卫子句：

```typescript
if (!ctx.state.user) {
  throw new UnauthorizedError();
}
```

### 9.5 返回给客户端的原始错误信息

**文件：** 各个路由处理器 **严重等级：** LOW

部分路由捕获错误后直接返回
`(err as Error).message`。这可能向攻击者泄露内部实现细节（表名、SQL
语法、文件路径）。

**建议修复：** 在服务端记录完整错误，返回通用的用户友好信息。

### 9.6 `audit_log` 表无限增长

**文件：** `lib/db/migrations/001_create_users.sql` **严重等级：** LOW

`audit_log` 表是追加式的，没有分区、归档或
TTL。在活跃使用的生产系统中，该表将无限增长。

**建议修复：** 添加按月分区或将旧记录移至冷存储的归档任务。

### 9.7 `customer_contacts` 表几乎未使用

**文件：** `lib/db/migrations/002_create_customers.sql` **严重等级：** LOW

`customer_contacts` 表在迁移 002 中创建，但应用直接在 `customers`
表上存储联系信息（`contact_name`、`contact_email`、`contact_phone`）。没有领域函数读写
`customer_contacts`。

**需要决策：** 要么实现完善的联系人管理功能，要么删除该表。

### 9.8 占位页面

**文件：**

- `routes/(dashboard)/equipment/index.tsx`
- `routes/(dashboard)/reagents/index.tsx`
- `routes/(dashboard)/reports/index.tsx`

三个页面均显示"功能开发中，敬请期待"。应实现这些功能或从导航侧边栏中移除。

---

## 10. 建议汇总

### 立即执行（安全）

1. 修复 `BarcodePrint.tsx` XSS — 用 DOM API 替换 `document.write()`
2. 为上传端点添加文件大小限制
3. 用显式空值检查替换 `user!` 断言

### 短期执行（质量）

4. 自动化会话清理
5. 提取共享工具函数（`formatDate`、`formatFileSize`、ZIP 构建器）
6. 添加领域函数单元测试
7. 添加 Dashboard E2E 测试
8. 清理返回给客户端的错误信息

### 中期执行（架构）

9. 定义行接口以减少 `any` 类型
10. 拆分大型领域文件（`order.ts` 有 872 行）
11. 添加 `audit_log` 分区
12. 实现或删除 `customer_contacts` 表
13. 创建 `README.md` 和贡献指南
