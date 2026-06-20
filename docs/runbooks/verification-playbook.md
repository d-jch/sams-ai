# SAMS 验证手册

**项目：** SAMS（样品与订单管理系统） **技术栈：** Fresh 2.x + Deno + PostgreSQL
18.4 **最后更新：** 2026-06-19

---

## 快速参考

```bash
deno fmt                    # Auto-format all files
deno task check             # fmt --check + lint + type check (main.ts)
deno test -A                # All unit + integration tests
deno test -A tests/unit/    # Unit tests only (no DB needed)
deno test -A tests/integration/  # Integration tests (needs DB)
deno task e2e               # Playwright browser tests
deno task build             # Build frontend assets
deno task migrate:status    # Check migration status
```

---

## 1. 变更类型 → 验证矩阵

### 1.1 仅文档 (`docs/`, `*.md`)

```bash
deno fmt --check docs/
```

就这些。文档不影响 `deno task check`（它对 `main.ts` 进行类型检查）。无需测试。

**何时停止：** 永远不需要——文档更改始终是安全的。

---

### 1.2 仅格式化 / 空白

```bash
deno fmt
deno task check
```

如果 `check` 通过，就完成了。仅格式化更改无需测试。

**何时停止：** 如果 `fmt` 后 `check` 失败，问题是预先存在的，或者 fmt
更改改变了语义（罕见）。

---

### 1.3 单元测试文件变更 (`tests/unit/`)

```bash
deno fmt
deno task check
deno test -A tests/unit/specific-file.test.ts
```

单元测试不需要数据库。先运行特定文件，然后运行所有单元测试：

```bash
deno test -A tests/unit/
```

**何时停止：**
如果新测试失败，修复测试。如果现有测试中断，检查是否是你的更改引起的。

---

### 1.4 集成测试文件变更 (`tests/integration/`)

```bash
deno fmt
deno task check
deno test -A tests/integration/specific-file.test.ts
```

集成测试需要运行中的 PostgreSQL 实例。它们会创建并清理自己的数据。

**何时停止：** 如果测试留下孤立记录，在 `finally`
块中添加清理。如果数据库不可达，停止并检查 Docker。

---

### 1.5 领域逻辑变更 (`lib/domain/`)

```bash
deno fmt
deno task check
deno test -A tests/unit/          # Existing unit tests
deno test -A tests/integration/   # Integration tests that use domain functions
```

领域变更可能影响：

- 状态转换 (`sample.ts`, `order.ts`)
- CRUD 操作 (`customer.ts`, `user.ts`, `result.ts`)
- 验证 (`sanger_reactions.ts`)

**何时停止：** 如果集成测试失败，领域变更破坏了数据库交互。回退并调查。

---

### 1.6 认证 / 中间件变更 (`lib/auth/`, `*_middleware.ts`)

```bash
deno fmt
deno task check
deno test -A tests/unit/auth-access.test.ts
deno test -A tests/unit/middleware-audit.test.ts
deno task e2e                       # Auth flows are E2E-tested
```

认证变更影响每个路由。运行完整的 E2E 测试套件以捕获以下方面的回归：

- 登录/登出流程
- 注册流程
- 会话处理
- 权限检查

**何时停止：** 如果 E2E
登录测试失败，认证变更破坏了会话处理。这很关键——立即回退。

---

### 1.7 路由处理器变更 (`routes/`)

```bash
deno fmt
deno task check
deno test -A                        # Full test suite
deno task e2e                       # Browser tests
```

路由变更需要最彻底的验证，因为它们影响：

- 请求处理 (GET/POST)
- 表单提交和重定向 (303)
- 权限检查 (`requirePermission`)
- 错误响应

**何时停止：** 如果 E2E 测试失败，检查：

- 表单上缺少 `f-client-nav={false}`
- 错误的重定向状态（应为 303）
- 缺少 `requirePermission` 调用
- `define.handlers()` / `define.page()` 类型错误

---

### 1.8 Island 组件 / 组件变更 (`islands/`, `components/`)

```bash
deno fmt
deno task check
deno task build                     # Verify Vite build succeeds
deno task e2e                       # Browser tests
```

Island 组件是客户端 hydrate 的 Preact 组件。构建验证可捕获：

- 导入错误
- Hydration 不匹配
- 缺少客户端代码

**何时停止：** 如果 `build` 失败，检查：

- 在 island 中导入了仅服务端的模块
- 向 island 传递了不可序列化的 props
- island 组件缺少 `export default`

---

### 1.9 数据库迁移变更 (`lib/db/migrations/`)

```bash
deno fmt
deno task check
deno task migrate:status            # Verify migration appears as pending
# DO NOT run `deno task migrate` — stop here for human review
```

迁移是不可逆的（没有回滚支持）。永远不要自动应用。

**何时停止：** 始终停止。编写迁移，验证其语法有效，然后停止等待人工审查。

---

### 1.10 依赖变更 (`deno.json`, `deno.lock`)

```bash
deno fmt
deno task check
deno test -A
deno task build
deno task e2e
```

依赖变更可能破坏任何东西。运行完整的验证套件。

**何时停止：** 如果依赖变更后任何步骤失败，立即回退。依赖问题很难增量调试。

---

## 2. 命令深入解析

### 2.1 `deno fmt`

**功能：** 使用 Deno 内置格式化器自动格式化项目中的所有
`.ts`、`.tsx`、`.md`、`.json` 文件。

**影响范围：**
除排除目录（`_fresh/`、`.agents`、`playwright-report/`、`test-results/`）外的所有内容。

**退出码：** 0 = 所有文件已格式化（或已格式化）。

**常见问题：**

- 如果它重新格式化了你不想更改的文件，先使用 `deno fmt --check`
  查看会发生什么变化。
- 它也会重新格式化 `deno.json` ——小心 JSON 变更。

---

### 2.2 `deno task check`

**功能：** 按顺序运行三个检查：

1. `deno fmt --check .` — 验证所有文件已格式化
2. `deno lint .` — 使用 `fresh` + `recommended` 规则运行 Deno linter
3. `deno check main.ts` — 从 `main.ts` 开始对整个应用进行类型检查

**退出码：** 0 = 三个都通过。

**解读失败：**

| 失败类型  | 输出模式                                  | 修复方法                        |
| --------- | ----------------------------------------- | ------------------------------- |
| 格式问题  | `Found X not formatted files`             | 运行 `deno fmt`                 |
| Lint 错误 | `error[no-explicit-any]` at file:line:col | 修复 lint 违规                  |
| Lint 警告 | `warn[...]` — 信息性，不会失败            | 可以忽略或修复                  |
| 类型错误  | `TS2345: Argument of type ...`            | 修复类型不匹配                  |
| 导入错误  | `TS2307: Cannot find module ...`          | 检查导入路径和 `deno.json` 导入 |

**已知的预先存在问题：** 工作树有约 43
个修改的源文件。其中一些可能有预先存在的类型或 lint 错误。与基线快照比较以区分。

---

### 2.3 `deno test -A`

**功能：** 运行项目中的所有 `*.test.ts` 文件。

**`-A` 标志：**
授予所有权限（网络、读、写、环境变量等）。因为测试需要访问数据库和文件系统，所以是必需的。

**退出码：** 0 = 所有测试通过。

**解读失败：**

| 失败模式                        | 可能原因                     |
| ------------------------------- | ---------------------------- |
| `error: Database not reachable` | PostgreSQL 未运行            |
| `error: PermissionDenied`       | 缺少 `-A` 标志               |
| `FAILED ... expected X, got Y`  | 断言失败 — 修复代码          |
| `error: NotFound`               | 缺少测试 fixture 或文件      |
| `steps failed: 1` 无断言详情    | 异步错误 — 检查 Promise 处理 |

**运行特定文件：**

```bash
deno test -A tests/unit/auth-access.test.ts     # Single file
deno test -A tests/unit/                        # All unit tests
deno test -A tests/integration/                 # All integration tests
```

---

### 2.4 `deno task e2e`

**功能：** 对开发服务器运行 Playwright 浏览器测试。

**前提条件：**

- 开发服务器必须运行中 (`deno task dev`)
- Chromium 必须已安装 (`deno task e2e:install`)
- 测试凭据：`admin` / `12345678`

**退出码：** 0 = 所有测试通过。

**解读失败：**

| 失败模式                                 | 可能原因                  |
| ---------------------------------------- | ------------------------- |
| `page.goto: net::ERR_CONNECTION_REFUSED` | 开发服务器未运行          |
| `Timeout 30000ms exceeded`               | 页面太慢或选择器未找到    |
| `expect(locator).toBeVisible()`          | 元素未渲染 — 检查 island  |
| `expect(page).toHaveURL()`               | 重定向未发生 — 检查处理器 |
| `Error: page.click: ... is not visible`  | 元素被 CSS 或条件隐藏     |

**运行特定测试：**

```bash
node node_modules/@playwright/test/cli.js test tests/e2e/auth/login.spec.ts
```

---

### 2.5 `deno task build`

**功能：** 通过 Vite 构建前端资产。编译 island、打包 CSS、生成静态文件。

**退出码：** 0 = 构建成功。

**常见失败：**

- island 中的导入错误（缺少模块）
- CSS 编译错误（无效的 Tailwind 类）
- Hydration 不匹配警告（不可序列化的 props）

---

### 2.6 `deno task migrate:status`

**功能：** 显示哪些迁移已应用，哪些待处理。

**退出码：** 0 = 命令成功（无论是否有待处理的迁移）。

**输出格式：**

```
Applied:  001_create_users.sql
Applied:  002_create_customers.sql
...
Pending:  014_new_migration.sql
```

**何时担心：** 如果之前已应用的迁移显示为 "pending"，`schema_migrations`
表可能已损坏。

---

## 3. 验证工作流

### 3.1 标准循环

每次代码变更后：

```bash
# 1. Format
deno fmt

# 2. Check (format + lint + type)
deno task check

# 3. Test (if domain/auth/route changed)
deno test -A

# 4. E2E (if route/island/component changed)
deno task e2e
```

### 3.2 快速循环（仅文档/测试）

```bash
deno fmt
deno task check
# 仅文档或仅测试的变更无需进一步测试
```

### 3.3 完整循环（依赖或架构变更）

```bash
deno fmt
deno task check
deno test -A
deno task build
deno task e2e
```

---

## 4. 失败决策树

```
命令失败？
├── deno fmt 失败？
│   └── 检查 JSON/TS 文件中的语法错误
│
├── deno task check 失败？
│   ├── 格式问题 → 运行 `deno fmt`，重试
│   ├── Lint 错误 → 修复特定违规
│   ├── 类型错误 → 修复类型不匹配
│   └── 导入错误 → 检查路径和 deno.json 导入
│
├── deno test 失败？
│   ├── 数据库不可达 → 检查 Docker、DATABASE_URL
│   ├── 断言失败 → 修复代码或测试
│   ├── 超时 → 检查无限循环或缺少 await
│   └── 预先存在？ → 与基线快照比较
│
├── deno task e2e 失败？
│   ├── 连接被拒绝 → 启动开发服务器
│   ├── 超时 → 检查页面加载时间、选择器
│   ├── 元素未找到 → 检查 island 是否 hydrate
│   └── URL 错误 → 检查重定向处理器
│
└── deno task build 失败？
    ├── 导入错误 → 检查模块路径
    ├── CSS 错误 → 检查 Tailwind 类
    └── Hydration 错误 → 检查 island props
```

---

## 5. 何时停止

### 立即停止的情况

1. **`deno task check` 失败且读取错误输出后无法识别原因。**
2. **同一测试在专注修复尝试后失败 3 次。**
3. **安全相关测试失败**（认证、RBAC、CSRF、会话）。
4. **数据库不可达**且重启 Docker 无济于事。
5. **你已对 10+ 个文件进行了更改**而未运行验证。

### 停止并记录的情况

1. **预先存在的失败**混淆了你的结果——记录它们并继续使用隔离检查。
2. **E2E 测试不稳定** ——记录不稳定的测试并跳过它。
3. **缺少依赖** ——记录缺失的依赖并停止。

### 永远不需要停止的情况

1. **格式化问题** ——始终可通过 `deno fmt` 修复。
2. **Lint 警告**（非错误）——仅信息性。
3. **你未更改的文件中的测试失败** ——记录并继续。

---

## 6. 预先存在的已知问题

### 6.1 工作树有未提交的用户工作

约 43 个源文件作为用户 Fresh 现代化工作的一部分被修改。`deno task check`
可能会报告这些文件中的错误。**不要修复这些。**

仅检查你的更改：

```bash
# 检查特定文件
deno fmt --check docs/runbooks/verification-playbook.md

# 检查特定目录
deno fmt --check docs/
```

### 6.2 E2E 测试可能不稳定

某些 E2E 测试依赖于时序（网络空闲、元素可见性）。如果测试间歇性失败：

1. 再次运行——如果通过了，说明不稳定。
2. 在报告中记录不稳定的测试。
3. 继续前进。

### 6.3 集成测试需要清理

集成测试会创建数据库记录。如果测试在执行过程中失败，残留记录可能影响后续测试。始终使用
`try/finally` 块。

---

## 7. 验证报告模板

会话结束后，生成验证报告：

```markdown
## 验证报告

### 运行的命令

| 命令              | 结果    | 备注             |
| ----------------- | ------- | ---------------- |
| `deno fmt`        | ✅ 通过 | 所有文件已格式化 |
| `deno task check` | ✅ 通过 | 无错误           |
| `deno test -A`    | ✅ 通过 | 27/27 测试通过   |
| `deno task e2e`   | ⚠️ 跳过 | 开发服务器未运行 |

### 变更的文件

| 文件                                     | 变更类型 |
| ---------------------------------------- | -------- |
| `docs/runbooks/verification-playbook.md` | 创建     |

### 发现的问题

无。

### 预先存在的问题

- 43 个修改的源文件（用户工作进行中）
- `deno task check` 报告用户修改文件中的错误
```
