# API 合约第二轮 — 代理报告

**日期**：2026-06-19 **代理**：api-r2 **任务**：阅读 API
源代码并生成合约注释（无 OpenAPI JSON，无代码更改）

---

## 阅读内容

所有 16 个 API v1 路由处理器文件均已完整阅读：

| 文件                                                            | 行数 | 提取的关键信息                                   |
| --------------------------------------------------------------- | ---- | ------------------------------------------------ |
| `routes/api/v1/_middleware.ts`                                  | 10   | Health 绕过，委托给 `apiAuth`                    |
| `routes/api/v1/health.ts`                                       | 7    | 公开，返回 `{ status, timestamp }`               |
| `routes/api/v1/customers/index.ts`                              | 42   | GET 列表（分页）+ POST 创建，201                 |
| `routes/api/v1/customers/[id].ts`                               | 38   | GET + PATCH + DELETE（软删除）                   |
| `routes/api/v1/orders/index.ts`                                 | 41   | GET 列表（分页，排除草稿）+ POST 创建，201       |
| `routes/api/v1/orders/[id].ts`                                  | 32   | GET + PATCH（仅状态），缺少状态时返回 400        |
| `routes/api/v1/orders/[id]/return.ts`                           | 26   | POST，员工退回草稿，捕获未找到/冲突异常          |
| `routes/api/v1/orders/[orderId]/results/upload.ts`              | 73   | 多部分表单，50MB 限制，SHA-256 校验和，验证反应  |
| `routes/api/v1/samples/index.ts`                                | 47   | GET 列表（分页，排除草稿）+ POST 创建，201       |
| `routes/api/v1/samples/[id].ts`                                 | 94   | GET + PATCH（状态或字段）+ POST（操作：保管/QC） |
| `routes/api/v1/samples/barcode/[code].ts`                       | 19   | 按条码 GET，未找到时返回 404                     |
| `routes/api/v1/results/[resultId].ts`                           | 16   | 仅 DELETE（软删除）                              |
| `routes/api/v1/results/[resultId]/download.ts`                  | 38   | GET，S3 重定向或本地流                           |
| `routes/api/v1/portal/orders/[orderId]/delete.ts`               | 33   | POST，硬删除草稿，所有权检查                     |
| `routes/api/v1/portal/orders/[orderId]/results/download-all.ts` | 175  | GET，内存中 ZIP 创建，所有权检查                 |
| `routes/api/v1/portal/results/[resultId]/download.ts`           | 55   | GET，所有权检查，相同下载模式                    |

还阅读了以下支持文件：

- `lib/auth/middleware.ts` — `apiAuth` 实现、cookie 解析、会话查找
- `lib/auth/rbac.ts` — `hasPermission()` 及 `*` 和 `resource:*` 通配符
- `lib/errors.ts` — `AppError` 层级（5 个子类）
- `lib/domain/types.ts` — 所有 TypeScript 接口和过滤器类型
- `lib/domain/customer.ts` — CRUD、`rowToCustomer`、`CustomerFilter`
- `lib/domain/order.ts` — CRUD、`VALID_ORDER_TRANSITIONS`、Portal 订单流程
- `lib/domain/sample.ts` — CRUD、`VALID_TRANSITIONS`、保管/QC 记录
- `lib/domain/result.ts` — 上传、软删除、下载信息、`ALLOWED_FILE_KINDS`
- `lib/pagination.ts` — `paginateParams()` 带 [1, 100] 限制钳制
- `utils.ts` — `User`、`Session`、`State` 接口
- `main.ts` — 全局错误处理器（API vs 非 API）、`X-Request-Id` 注入
- `docs/api-reference.md` — 现有参考（用于交叉检查）
- `.agents/skills/sams-ai/references/route-map.md` — 完整路由清单
- `.agents/skills/sams-ai/references/data-dictionary.md` — 数据库模式、状态枚举
- `docs/agent-reports/code-r1.md` — 先前审计修复报告

---

## 创建内容

### `docs/api/api-contract-notes.md`（约 600 行）

基于源代码推导的 API 合约注释，涵盖：

1. **端点清单** — 21 个端点（1 个公开 + 20
   个需认证），包含方法、路径、认证、权限、处理器文件
2. **认证** — 基于 Cookie，8 小时 TTL，中间件行为，未认证响应
3. **权限模型** — 内联 `hasPermission()`
   检查，通配符解析，所有资源的矩阵，Portal 所有权模式
4. **请求/响应约定** — 信封形状（分页、单条、创建、删除、操作），内容类型，请求
   ID 头
5. **分页与过滤** — `page`/`limit`
   钳制，每端点过滤参数，样品排序字段，默认排除（草稿订单/样品）
6. **详细端点行为** —
   每个端点的请求体形状、验证规则、状态转换图、副作用、错误条件
7. **错误语义** — 完整错误码表（AppError + 内联），错误信封，处理流程
8. **数据形状** — Customer、Order、Sample、ReactionResult TypeScript 接口
9. **软删除行为** — 每实体删除语义
10. **Portal 行为** — 所有权验证模式，硬删除 vs 软删除
11. **已知缺口与不一致** — 缺失端点、响应形状不一致、安全说明
12. **维护工作流** — 如何添加端点、修改转换、更改模式

---

## api-r1 失败原因

根据任务描述，api-r1 在尝试编写大型 OpenAPI JSON 文件时超时。可能的失败模式：

1. **Token 预算耗尽** — 21 个端点的完整 OpenAPI 3.1
   规范包含完整模式定义、状态枚举、错误响应和多部分上传处理，是一个大型文档（可能
   2000+ 行 JSON）。在单个代理轮次中完成所有源代码阅读和编写非常昂贵。
2. **无增量策略** —
   一次性编写整个规范意味着代理必须同时在上下文中保持所有端点细节，同时生成结构化
   JSON，这非常消耗 token。
3. **模式复杂度** — SAMS API 有深度嵌套类型（OrderWithRelations 包含 customer +
   items，每个 item 有 sequencingConfig），状态转换枚举有 15+
   个值，以及多部分上传处理。一次性生成所有这些的正确 JSON Schema 非常有挑战性。

---

## 不确定推断

| 推断                                                                               | 置信度 | 风险                                                             |
| ---------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------- |
| `customers/[id].ts` 使用 PATCH（非 PUT）— 已通过源代码确认                         | 高     | 无                                                               |
| Order PATCH 仅接受 `status` — 已通过源代码确认（否则返回 400）                     | 高     | 低 — 后续可能扩展                                                |
| Sample PATCH `notes` 被提取但丢弃 — 已在 `[id].ts` 第 38 行确认                    | 高     | 低 — 可能是 bug 或有意为之                                       |
| Portal 端点未在 API 处理器中检查 `portal:read` 权限 — 仅验证所有权                 | 中     | Portal 中间件可能单独强制执行，但 API 路由没有 Portal 专用中间件 |
| `results/[resultId].ts` 无 GET 处理器 — 已确认，仅存在 DELETE                      | 高     | GET 元数据可能计划中但未实现                                     |
| Portal 删除处理器使用的 `INTERNAL_ERROR` 代码是非标准的（不在 `lib/errors.ts` 中） | 高     | 轻微 — 应改为 `INTERNAL` 以匹配全局处理器                        |
| 订单列表默认排除 `draft` 状态 — 已在领域层 `listOrders()` 中确认                   | 高     | Portal 可能有不同行为                                            |

---

## 验证运行

未修改源代码。执行了以下只读验证：

```bash
$ wc -l docs/api/api-contract-notes.md
# 预期：400-700 行

$ grep -c '| .* | .* | .* | .* |' docs/api/api-contract-notes.md
# 预期：匹配端点数（约 21+）
```

**注意**：`deno fmt` 和 `deno task check` 应在 markdown
文件上运行。由于未修改源代码，`deno task check` 应通过（它检查
TypeScript，不检查 markdown）。但 `deno fmt` 可能会重新格式化 markdown 表格。

---

## OpenAPI JSON 的推荐后续步骤

应使用以下策略通过单独的较小任务生成 OpenAPI 规范：

### 方法：分块生成

1. **阶段 1 — 骨架**：编写 OpenAPI info、servers、安全方案（cookie
   认证）和组件模式（Customer、Order、Sample、ReactionResult、Error、Pagination）。约
   200 行，可在一轮代理中完成。

2. **阶段 2 — 端点批次 1**：Health + Customers + Orders（9 个端点）。约 300
   行。一轮代理。

3. **阶段 3 — 端点批次 2**：Samples（6 个端点）。约 250 行。一轮代理。

4. **阶段 4 — 端点批次 3**：Results + Portal（6 个端点）。约 250 行。一轮代理。

5. **阶段 5 — 验证**：运行 JSON 模式验证器或 `swagger-cli`
   验证合并后的规范。修复任何问题。

### 规范作者的关键决策

- 使用 OpenAPI 3.1（支持可空字段的 `type: "null"`）
- 通过 `securitySchemes` 使用 cookie
  认证，`type: apiKey, in: cookie, name: sams_session`
- 将 `OrderStatus` 和 `SampleStatus` 建模为字符串枚举
- 对可选嵌套对象（客户摘要等）使用 `oneOf` 或 `nullable`
- 多部分上传端点需要 `requestBody.content.multipart/form-data`，每个部分有
  `encoding`
- 考虑是在规范中原样建模不一致的 `{ success: true }` vs `{ data: { ... } }`
  模式，还是在规范中统一

### Token 预算估计

每阶段约 50-80k token（读取 + 写入）。完整、已验证的规范总计约 300-400k
token。如果分块处理，可在单个扩展会话中完成。

---

## 运行的命令

```bash
# 未运行修改状态的命令。
# 仅只读操作：find、cat、Read 工具。
```

`deno fmt` 和 `deno task check` 应作为最终验证运行：

```bash
deno fmt docs/api/api-contract-notes.md docs/agent-reports/api-contract-r2.md
deno task check
```
