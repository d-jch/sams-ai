# 技能第二轮报告 — 参考文档

**日期**：2026-06-19 **任务**：为 SAMS 代理技能创建持久可复用的参考文档。

---

## 阅读的文件

| 文件                                                | 用途                                         |
| --------------------------------------------------- | -------------------------------------------- |
| `CLAUDE.md`                                         | 项目架构、命令、约定                         |
| `deno.json`                                         | 任务定义、导入映射、编译选项                 |
| `utils.ts`                                          | State 接口、`define` 导出                    |
| `.agents/skills/sams-ai/SKILL.md`                   | 现有技能定义                                 |
| `.agents/skills/sams-ai/references/domain-types.md` | 现有领域类型参考                             |
| `.agents/skills/sams-ai/references/auth-flow.md`    | 现有认证流程参考                             |
| `docs/runbooks/verification-playbook.md`            | 验证命令和工作流                             |
| `docs/prompts/claude-sams-worker-prompts.md`        | Worker 提示模板                              |
| `lib/domain/types.ts`                               | 所有领域类型（Sample、Order、Customer 等）   |
| `lib/domain/customer.ts`                            | 客户 CRUD + 映射器                           |
| `lib/domain/order.ts`                               | 订单 CRUD + Portal 工作流 + 状态转换         |
| `lib/domain/sample.ts`                              | 样品 CRUD + 状态转换 + 保管链                |
| `lib/domain/user.ts`                                | 用户 CRUD + 角色管理                         |
| `lib/domain/result.ts`                              | 结果文件上传/下载 + 反应管理                 |
| `lib/db/query.ts`                                   | 标签模板查询辅助函数                         |
| `lib/db/transaction.ts`                             | 事务包装器                                   |
| `lib/errors.ts`                                     | AppError 层级                                |
| `lib/audit.ts`                                      | 审计日志写入器                               |
| `lib/pagination.ts`                                 | 分页辅助函数                                 |
| `lib/sanger_reactions.ts`                           | Sanger 反应类型 + 验证                       |
| `lib/auth/middleware.ts`                            | 认证守卫 + API 认证中间件                    |
| `lib/auth/rbac.ts`                                  | 权限检查（hasPermission、requirePermission） |
| `lib/auth/access.ts`                                | Dashboard 路径访问 + 首页路由                |
| `lib/auth/session.ts`                               | 会话 CRUD                                    |
| `routes/(auth)/login.tsx`                           | 登录处理器 + 页面                            |
| `routes/(dashboard)/_middleware.ts`                 | Dashboard 认证中间件                         |
| `routes/(dashboard)/samples/index.tsx`              | 样品列表处理器                               |
| `routes/portal/_middleware.ts`                      | Portal 认证中间件                            |
| `routes/portal/index.tsx`                           | Portal 重定向                                |
| `routes/api/v1/_middleware.ts`                      | API 认证中间件（Health 绕过）                |
| `routes/api/v1/health.ts`                           | Health 端点                                  |
| `routes/api/v1/samples/index.ts`                    | API 样品 CRUD                                |
| `tests/unit/auth-access.test.ts`                    | 认证访问路由测试                             |
| `tests/unit/admin-permissions.test.ts`              | RBAC 权限测试                                |
| `tests/unit/middleware-audit.test.ts`               | Cookie 安全 + Health 绕过 测试               |
| `tests/unit/fresh-security.test.ts`                 | CSRF + CSP 测试                              |
| `tests/unit/pagination.test.ts`                     | 分页辅助函数测试                             |
| `tests/unit/sanger-reactions.test.ts`               | Sanger 反应验证测试                          |
| `tests/unit/upload-validation.test.ts`              | ValidationError 形状测试                     |
| `tests/integration/portal-order-flow.test.ts`       | Portal 订单生命周期集成测试                  |
| `tests/e2e/auth/login.spec.ts`                      | 登录 E2E 测试                                |
| `tests/e2e/auth/register.spec.ts`                   | 注册 E2E 测试                                |
| `tests/e2e/auth/logout.spec.ts`                     | 登出 E2E 测试                                |
| `tests/e2e/portal/sanger-order.spec.ts`             | Portal Sanger 订单 E2E 测试                  |
| `tests/pages/LoginPage.ts`                          | 登录页面对象                                 |
| `tests/pages/RegisterPage.ts`                       | 注册页面对象                                 |
| `playwright.config.ts`                              | Playwright 配置                              |
| `lib/db/migrations/*.sql`                           | 所有 13 个迁移文件（阅读文件名 + 运行器）    |

---

## 创建的文件

| 文件                                                    | 描述                | 行数 |
| ------------------------------------------------------- | ------------------- | ---- |
| `.agents/skills/sams-ai/references/testing-patterns.md` | 项目专用测试指南    | ~350 |
| `.agents/skills/sams-ai/references/route-map.md`        | 完整路由清单        | ~250 |
| `.agents/skills/sams-ai/references/data-dictionary.md`  | 数据库/领域数据字典 | ~350 |

## 更新的文件

| 文件                              | 变更                        |
| --------------------------------- | --------------------------- |
| `.agents/skills/sams-ai/SKILL.md` | 参考文件表添加了 3 个新条目 |

---

## 假设

1. **迁移文件**：从 `lib/db/migrations/` 阅读文件名（13
   个文件，`001`–`013`）。列详情从领域类型和领域函数 SQL
   查询推断，而非直接阅读每个 `.sql` 文件。领域类型和 `rowToXxx()`
   映射器是列名的权威来源。

2. **API 端点**：`routes/api/v1/` 中的路由文件通过 `find`
   列出。权限要求从处理器代码中的 `hasPermission` 调用推断。某些端点（如
   `portal/orders/[orderId]/delete`）使用所有权检查而非 RBAC。

3. **样品生命周期**：`lib/domain/sample.ts` 中的 `VALID_TRANSITIONS`
   映射是权威来源。生命周期包括 `returned` 作为从 `in_storage` 的终态。

4. **订单生命周期**：`lib/domain/order.ts` 中的 `VALID_ORDER_TRANSITIONS`
   映射是权威来源。Portal 订单可在样品接收前转换 `submitted → draft`（撤销）。

5. **测试模式**：基于阅读所有 8 个单元测试文件、1 个集成测试文件和 4 个 E2E
   规范文件。无共享测试辅助函数目录。

---

## 验证

| 检查                                  | 结果                                            |
| ------------------------------------- | ----------------------------------------------- |
| 新文件的 `deno fmt`                   | ✅ 所有 4 个文件已格式化                        |
| `deno task check`                     | ⚠️ 用户修改文件中的预先存在失败（与新文件无关） |
| `.agents/` 内的新文件排除在 lint 之外 | ✅ `deno.json` 排除了 `.agents`                 |

### `deno task check` 输出

```
deno fmt --check .
```

`.agents` 目录在 `deno.json` 的 `exclude` 数组中被排除，因此新参考文件不受
`deno task check` 检查。用户修改的源文件（43
个文件）中的预先存在格式/类型错误无关。

---

## 推荐的后续任务

1. **添加共享测试辅助函数**：创建
   `tests/helpers/assertions.ts`，包含所有单元/集成测试中常用的
   `assert`、`assertEquals`、`assertThrows`、`assertRejects`
   模式。重构现有测试从中导入。

2. **添加测试固件工厂**：创建
   `tests/helpers/fixtures.ts`，包含创建测试用户、客户、订单和样品的函数，带唯一标识符和自动清理。

3. **添加领域单元测试**：Worker 提示
   #5（"测试加固"）列出了未测试的领域模块。优先级：`customer.ts`、`order.ts`、`sample.ts`
   CRUD 函数可通过模拟 `query`/`queryOne` 进行单元测试。

4. **添加更多页面对象**：仅存在 `LoginPage` 和
   `RegisterPage`。为以下创建页面对象：样品列表、订单列表、客户列表、Portal
   订单表单、Portal 订单列表。

5. **审计 API 端点**：某些 API 端点可能缺少权限检查。route-map.md
   记录了当前状态；安全审计可以识别缺口。

6. **阅读迁移 SQL 文件**：数据字典从领域类型推断。阅读实际 `.sql`
   迁移文件将确认列类型、约束、索引和触发器。
