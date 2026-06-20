执行错误 — 只读，我将直接输出报告而非写入文件。

---

# SAMS lib/ 与迁移审计 — 2026-06-19

范围：`lib/`（42 个文件）和 `lib/db/migrations/`（13 个 SQL
文件）。只读；未修改文件。

---

## 1. 模块图

```
lib/
├── audit.ts                    # 审计日志写入器（INSERT INTO audit_log）
├── barcode.ts                  # Code 128B 编码器 + SVG 渲染器
├── errors.ts                   # AppError 层级（NotFound、Validation、Forbidden、Unauthorized、Conflict）
├── pagination.ts               # paginateParams() + paginatedResult<T>()
├── sanger_reactions.ts         # Sanger 反应类型、验证、空行工厂
├── validation.ts               # required()、maxLength()、isEmail()、oneOf()
├── auth/
│   ├── access.ts               # getAuthenticatedHome()、canAccessDashboardPath()
│   ├── middleware.ts           # authGuard（cookie 重定向）、apiAuth（JSON 401）
│   ├── password.ts             # PBKDF2-SHA256 哈希/验证（100k 次迭代）
│   ├── ratelimit.ts            # 内存登录速率限制器（15 分钟内 10 次尝试）
│   ├── rbac.ts                 # hasPermission()、requirePermission()
│   └── session.ts              # 创建/获取/删除会话、getUserPermissions()
├── db/
│   ├── create-user.ts          # CLI 用户创建脚本
│   ├── pool.ts                 # pg Pool 单例（延迟加载，默认 20 连接）
│   ├── query.ts                # query<T>()、queryOne<T>()、execute() — 标签模板 + 原始字符串
│   ├── seed.ts                 # 角色 + 管理员用户种子数据
│   ├── transaction.ts          # withTransaction<T>()
│   └── migrations/
│       ├── runner.ts           # 迁移运行器（up/status）
│       ├── 001_create_users.sql
│       ├── 002_create_customers.sql
│       ├── 003_create_samples.sql
│       ├── 004_create_orders.sql
│       ├── 005_customer_user_link.sql
│       ├── 006_add_constraints.sql
│       ├── 007_code_sequences.sql
│       ├── 008_audit_entity_id_text.sql
│       ├── 009_portal_submitted_status.sql
│       ├── 010_seed_roles.sql
│       ├── 011_last_login_trigger.sql
│       ├── 012_reaction_results.sql
│       └── 013_result_permissions.sql
├── domain/
│   ├── customer.ts             # CRUD、软删除、审计
│   ├── order.ts                # CRUD、Portal Sanger 流程、状态转换、审计
│   ├── result.ts               # 结果文件 CRUD、上传到存储、软删除
│   ├── result-cleanup.ts       # 在保留期后清除软删除的结果文件
│   ├── sample.ts               # CRUD、状态转换、保管事件、QC、审计
│   ├── types.ts                # 所有领域接口 + 过滤器类型
│   └── user.ts                 # 用户 CRUD、角色分配、软删除/恢复
├── http/
│   └── security.ts             # CSRF 来源、CSP 指令
└── storage/
    ├── mod.ts                  # getStorage() 单例、buildStorageKey()
    ├── local.ts                # LocalStorageProvider（文件系统）
    ├── s3.ts                   # S3StorageProvider（AWS SDK）
    └── types.ts                # StorageProvider 接口
```

---

## 2. 数据库 / 查询安全发现

### 2.1 标签模板参数化 — ✅ 安全

`lib/db/query.ts:6-21` — `buildQuery()`
正确地将标签模板字面量转换为参数化查询（`$1, $2, …`）。所有领域文件使用此路径。原始字符串回退（第
7-8 行）将 `values` 作为 `args` 传递，当调用者使用 `$N` 风格占位符时也是安全的。

### 2.2 动态 WHERE/ORDER BY 构建 — ✅ 安全（有注意事项）

`lib/domain/sample.ts:136-143` — 排序字段通过 `ALLOWED_SORT`
映射白名单；排序方向为二元的 `"ASC"/"DESC"`。无注入向量。

`lib/domain/customer.ts:46-63`、`lib/domain/order.ts:299-324` — 动态 WHERE
子句使用索引的 `$N` 占位符。参数索引正确递增。

### 2.3 ⚠️ `getUserById` 条件片段 — 低风险

`lib/domain/user.ts:121-123`：

```ts
${includeDeleted ? query`` : query`AND deleted_at IS NULL`}
```

这在另一个标签模板中嵌入了一个**查询对象**（`query()` 调用返回 `T[]`
的结果）。它之所以有效是因为内部调用返回空，但语义上是错误的 — `query`
旨在返回行，而非 SQL 片段。如果 `query`
函数签名发生变化，这可能会悄无声息地破坏。

### 2.4 ⚠️ `query` 接受原始字符串 — 设计风险

`lib/db/query.ts:7-8` — 当 `strings` 是普通 `string` 时，它直接作为 SQL
文本传递。当前调用者使用参数化的 `$N`
占位符，但没有编译时强制。未来的调用者可能会意外地将用户输入插值到字符串中。

### 2.5 N+1 查询模式

- `lib/domain/result.ts:69-98`（`getReactionsByOrderItemId`）和
  `lib/domain/result.ts:100-133`（`getResultsByOrderId`）—
  两者先获取反应，然后循环并逐个获取每个反应的 result_files。应使用单个 JOIN 或
  `WHERE reaction_id = ANY($1)`。
- `lib/domain/user.ts:104-112`（`listUsers`）—
  在循环中为每个用户获取角色（每行调用 `getUserRoles`）。应 JOIN 或批量处理。

### 2.6 无连接池耗尽防护

`lib/db/pool.ts` — 池大小默认为 20。每个 `query()`/`execute()`
调用获取并释放连接。无超时或队列深度监控。在高负载下，池可能会饥饿。

---

## 3. 认证 / 会话 / RBAC 发现

### 3.1 密码哈希 — ✅ 强

`lib/auth/password.ts` — PBKDF2-SHA256，100,000 次迭代，16
字节随机盐，常量时间比较（第 59-63 行）。良好。

### 3.2 速率限制器 — ⚠️ 内存中，无清理

`lib/auth/ratelimit.ts` — `attempts` Map 无限增长；15
分钟窗口外的旧条目在读取时被过滤但从未从 Map
中移除。在持续登录尝试下，内存无限增长。此外，速率限制在多个服务器实例间不共享（无共享状态）。

### 3.3 会话 Cookie — ⚠️ 验证创建时的 HttpOnly

`lib/auth/middleware.ts:43-45` — 清除过期会话时，`Set-Cookie` 包含
`HttpOnly`。但中间件本身从不设置正向会话 cookie —
它只读取或清除。如果登录路由未设置 `HttpOnly` 就设置了 cookie，通过 XSS
的会话劫持是可能的。**验证登录路由设置了
`HttpOnly; SameSite=Strict; Secure`（生产环境）。**

### 3.4 `requirePermission` 抛出 Response，而非 Error

`lib/auth/rbac.ts:18-28` — `requirePermission()` 抛出原始 `Response` 对象。这是
Fresh 的约定（抛出响应用于短路），但任何检查 `instanceof Error` 的 `catch (err)`
块都会错过它。如果领域函数在 `try/catch` 内调用 `requirePermission`，抛出的
Response 将作为未处理异常传播。

### 3.5 "Own" 权限从未强制执行

`lib/db/seed.ts:18` 和 `010_seed_roles.sql:8` 为 `customer` 角色定义了
`sample:own` 和 `order:own` 权限。然而，`lib/auth/rbac.ts` 仅检查精确匹配和
`resource:*` 通配符 — 没有代码将 `sample:own` 解析为"此用户拥有此样品"。Portal
路由改用 `customer_id` 查找，使这些权限字符串成为死代码/误导性。

### 3.6 无 CSRF 保护中间件

`lib/http/security.ts` 定义了 `csrfOriginsForEnv()` 但认证栈中没有 CSRF
中间件。POST/PUT/DELETE 请求仅依赖 `SameSite=Strict`
cookie，这是部分防御但不是完整的 CSRF 保护（较旧的浏览器、某些移动环境）。

### 3.7 `getClientIp` 信任 X-Forwarded-For

`lib/auth/middleware.ts:12-15` — `getClientIp()` 直接读取
`X-Forwarded-For`，不验证请求是否通过可信代理。在反向代理后面的生产环境中这是可以的；如果直接暴露，客户端可以伪造
IP。

---

## 4. 领域重复

### 4.1 Portal 订单删除 — 重复逻辑

`lib/domain/order.ts:685-726`（`deletePortalDraftOrder`）和
`lib/domain/order.ts:96-164`（`replacePortalOrderChildren`）都包含相同的子项删除逻辑：

```ts
DELETE FROM samples WHERE order_id = $1
DELETE FROM result_files WHERE reaction_id IN (...)
DELETE FROM order_item_reactions WHERE order_item_id IN (...)
DELETE FROM order_items WHERE order_id = $1
```

应提取共享的 `deleteOrderChildren(client, orderId)` 辅助函数。

### 4.2 Portal 撤销 vs 员工退回 — 几乎相同

`lib/domain/order.ts:583-625`（`revokePortalOrder`）和
`lib/domain/order.ts:631-683`（`returnOrder`）仅在以下方面不同：

- 谁可以调用（客户 vs 员工）
- 审计日志 `reason` 字段
- 错误消息文本

核心逻辑（检查 `has_received_sample` → 更新订单状态 → 更新样品状态）是相同的。

### 4.3 审计日志 — 不一致的路径

- `lib/domain/sample.ts:322-334` — 在 `transitionSampleStatus` 内通过原始 SQL
  直接插入 `audit_log`
- `lib/domain/sample.ts:365-380` — 在 `recordCustodyEvent` 中相同模式
- 所有其他领域文件使用 `lib/audit.ts` 中的 `logAudit()`

直接 SQL 路径绕过了 `logAudit()`
的任何未来更改（例如添加结构化日志、异步缓冲）。

### 4.4 代码生成模式 — 重复 3 次

`lib/domain/customer.ts:131-133`、`lib/domain/order.ts:413-416`、`lib/domain/sample.ts:235-238`
— 每个使用相同模式：

```ts
const codeRow = await queryOne<{ code: string }>`
  SELECT 'PREFIX-' || ... || LPAD(nextval('..._seq')::text, N, '0') as code
`;
```

应是共享的 `generateCode(prefix, seqName, padLen)` 辅助函数。

---

## 5. 存储 / 结果文件风险

### 5.1 ⚠️ 本地存储中的路径遍历

`lib/storage/local.ts:18` — `join(this.baseDir, key)` 不阻止键中的 `../`。如果
`key` 包含路径遍历序列，文件可能被写到 `baseDir` 之外。

缓解：`buildStorageKey()`（`lib/storage/mod.ts:55-62`）从 UUID
生成键，因此当前调用点是安全的。但 `LocalStorageProvider`
本身对任意键是不安全的。

**修复**：在 `upload()`/`download()`/`delete()` 中添加验证：

```ts
const resolved = resolve(filePath);
if (!resolved.startsWith(resolve(this.baseDir))) {
  throw new Error("Path traversal");
}
```

### 5.2 S3 上传将整个文件缓冲到内存中

`lib/storage/s3.ts:98-113`（`collectStream`）— 将整个上传流读入 `Uint8Array`
后再发送到 S3。大文件（例如测序结果的 ZIP 存档）将消耗等量内存。

`lib/storage/local.ts:22-25` — 直接流式写入磁盘。良好。

### 5.3 软删除不移除存储对象

`lib/domain/result.ts:264-286`（`softDeleteResultFile`）— 在数据库行上设置
`deleted_at` 但不从存储中删除对象。实际存储清理仅通过
`purgeDeletedResults()`（`lib/domain/result-cleanup.ts`）进行，必须手动或通过
cron 运行。

风险：如果 `purgeDeletedResults()`
从未被调度，存储成本无限增长，"已删除"文件仍可通过直接存储键访问。

### 5.4 领域层无文件大小限制或 MIME 类型验证

`lib/domain/result.ts:183-262`（`uploadResultFile`）— 接受调用者的
`fileSizeBytes` 和 `mimeType`，但不验证最大值或允许列表。实际大小限制取决于 HTTP
处理器，在 `lib/` 之外。

---

## 6. 迁移 / 种子风险

### 6.1 ⚠️ 迁移运行器无回滚支持

`lib/db/migrations/runner.ts` — 仅支持 `up` 和 `status`。无 `down`
或回滚机制。批次中间失败的迁移使数据库处于不一致状态（尽管每个迁移在事务中包装）。

### 6.2 ⚠️ 迁移 010 + Seed.ts 角色冲突

`010_seed_roles.sql` 和 `lib/db/seed.ts` 都使用 `ON CONFLICT ... DO UPDATE`
插入相同的角色行。这是幂等的，但意味着迁移和种子脚本**不是独立的真相来源** —
如果一个被编辑而另一个未被编辑，最后运行的会静默胜出。

### 6.3 迁移 008 不可逆

`008_audit_entity_id_text.sql` —
`ALTER TABLE audit_log ALTER COLUMN entity_id TYPE text` —
这是单向类型更改。反转需要验证所有现有值是有效的 UUID。

### 6.4 迁移 012 回填可能很慢

`012_reaction_results.sql:44-73` — `DO $$` 块迭代所有带 `sequencing_config` 的
`order_items`，并在 PL/pgSQL 中逐个插入反应。对于大数据集，这可能很慢并持有锁。

### 6.5 无迁移测试

没有测试验证迁移在全新数据库上能否干净应用或是否幂等。运行器本身未被测试。

### 6.6 序列重置风险

`007_code_sequences.sql` 创建从 1
开始的序列。如果从备份恢复数据库而不重置序列，代码生成将产生重复（`UNIQUE`
约束冲突）。

---

## 7. 额外发现

### 7.1 CSP 使用 `unsafe-inline`

`lib/http/security.ts:28` — `script-src 'self' 'unsafe-inline'`
允许内联脚本，削弱了 XSS 保护。Fresh 2.x 可能需要此用于 Island
组件水合，但应记录为已知权衡。

### 7.2 `barcode.ts` SVG 输出未转义

`lib/barcode.ts:193` — `${displayText}` 直接插入 SVG XML 而未转义。如果
`displayText` 包含 `<`、`>`、`&` 或 `"`，SVG
会格式错误。由于条码通常是字母数字，风险较低，但值得添加防御性 `escapeXml()`。

### 7.3 `result-cleanup.ts` 独立运行时挂起

`lib/domain/result-cleanup.ts:41-46` — `import.meta.main` 守卫允许作为
`deno run -A lib/domain/result-cleanup.ts` 运行。这调用 `getStorage()` 和 `pool`
但从不调用 `pool.end()`，因此进程挂起。

---

## 8. 前 10 个重构候选

| #  | 文件                                                        | 问题                                                                                               | 工作量 |
| -- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------ |
| 1  | `domain/order.ts`                                           | 提取共享的 `deleteOrderChildren()` 以去重 `deletePortalDraftOrder` 和 `replacePortalOrderChildren` | 小     |
| 2  | `domain/order.ts`                                           | 合并 `revokePortalOrder` 和 `returnOrder` 为单个 `revertOrderToDraft(orderId, actorRole, userId)`  | 小     |
| 3  | `domain/result.ts`                                          | 修复 `getReactionsByOrderItemId` 和 `getResultsByOrderId` 中的 N+1 查询 — 使用 JOIN 或 `ANY($1)`   | 中     |
| 4  | `domain/user.ts`                                            | 修复 `listUsers` 中的 N+1 — 使用单个 JOIN 查询批量获取角色                                         | 小     |
| 5  | `domain/customer.ts`、`domain/order.ts`、`domain/sample.ts` | 提取 `generateCode(prefix, seqName, padLen)` 辅助函数                                              | 小     |
| 6  | `domain/sample.ts`                                          | 将直接 `audit_log` INSERT 替换为 `logAudit()` 调用（第 322-334 行、第 365-380 行）                 | 小     |
| 7  | `storage/local.ts`                                          | 在 `upload/download/delete` 中添加路径遍历防护                                                     | 小     |
| 8  | `auth/ratelimit.ts`                                         | 添加过期条目的定期清理；考虑多实例使用 Redis                                                       | 中     |
| 9  | `domain/result-cleanup.ts`                                  | 在 `import.meta.main` 块中添加 `await pool.end()`                                                  | 小     |
| 10 | `auth/rbac.ts`                                              | 记录或移除 `sample:own`/`order:own` 权限；如需要添加所有权解析逻辑                                 | 中     |

---

## 9. 需要的测试

### 关键（无覆盖）

| 领域                          | 原因                            | 建议测试                                                        |
| ----------------------------- | ------------------------------- | --------------------------------------------------------------- |
| `domain/customer.ts` CRUD     | 核心业务实体，无单元测试        | 单元：使用模拟数据库的 create/update/delete                     |
| `domain/order.ts` Portal 流程 | 复杂事务流程，无单元测试        | 单元：`createPortalSangerOrderWithSamples`、`submitPortalOrder` |
| `domain/sample.ts` 状态转换   | 15 个状态的状态机，无单元测试   | 单元：所有有效 + 无效转换                                       |
| `domain/result.ts` 上传       | 文件上传 + 数据库插入，无测试   | 单元：使用模拟存储的 `uploadResultFile`                         |
| `auth/session.ts`             | 会话生命周期，无测试            | 单元：create/get/delete、过期行为                               |
| `auth/password.ts`            | 密码哈希，无测试                | 单元：哈希格式、往返验证、错误密码失败                          |
| `db/migrations/runner.ts`     | 迁移运行器，无测试              | 集成：在全新数据库上应用所有，验证幂等性                        |
| `storage/local.ts`            | 文件 I/O，无测试                | 单元：upload/download/delete 循环、路径遍历拒绝                 |
| `pagination.ts`               | 边界情况（page 0、limit > 100） | 单元：边界值                                                    |

### 现有覆盖（供参考）

| 测试文件                                      | 覆盖范围                  |
| --------------------------------------------- | ------------------------- |
| `tests/unit/auth-access.test.ts`              | `lib/auth/access.ts`      |
| `tests/unit/sanger-reactions.test.ts`         | `lib/sanger_reactions.ts` |
| `tests/unit/fresh-security.test.ts`           | `lib/http/security.ts`    |
| `tests/integration/portal-order-flow.test.ts` | Portal 订单创建流程       |
| `tests/e2e/auth/*.spec.ts`                    | 登录/注册/登出 UI         |
| `tests/e2e/portal/sanger-order.spec.ts`       | Portal Sanger 订单 E2E    |

### 缺口总结

- 任何 `domain/*.ts` 文件 **0 个单元测试**
- `auth/session.ts`、`auth/password.ts`、`auth/ratelimit.ts` **0 个单元测试**
- 迁移运行器 **0 个集成测试**
- 存储提供者 **0 个测试**
- 仅存在 3 个单元测试文件；其余为 E2E

---

## 10. 绕过领域层的路由

13 个路由文件直接从 `lib/db/query.ts` 导入
`query`/`queryOne`/`execute`，绕过了领域层的验证、审计日志和权限检查：

- `routes/(auth)/login.tsx`、`routes/(auth)/register.tsx`
- `routes/portal/my-orders/index.tsx`、`routes/portal/my-orders/[id].tsx`、`routes/portal/my-orders/new.tsx`
- `routes/portal/profile.tsx`
- `routes/(dashboard)/orders/[id]/index.tsx`、`routes/(dashboard)/orders/new.tsx`
- `routes/(dashboard)/samples/[id]/edit.tsx`、`routes/(dashboard)/samples/new.tsx`
- `routes/api/v1/portal/orders/[orderId]/delete.ts`
- `routes/api/v1/portal/results/[resultId]/download.ts`
- `routes/api/v1/portal/orders/[orderId]/results/download-all.ts`
