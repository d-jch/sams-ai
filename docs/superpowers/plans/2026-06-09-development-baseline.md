# 开发基线实现计划

> **致 AI 工作者：** 必需子技能：使用
> superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans
> 逐任务实施此计划。步骤使用复选框 (`- [ ]`) 语法进行跟踪。

**目标：** 使仓库检查、构建、PostgreSQL 集成测试和 Playwright E2E 测试可重复。

**架构：** 保持应用门禁与仅测试的 Playwright 类型独立，通过 Deno 显式启动 npm
工具，并提供隔离的 Docker PostgreSQL
服务用于数据库验证。每个独立有用的绿色基线后提交。

**技术栈：** Deno 2.8、Fresh 2、Vite 7、Playwright、PostgreSQL 18、Docker
Compose

---

### 任务 1：应用检查和构建

**文件：**

- 修改：`deno.json`
- 修改：`islands/BarcodeScanner.tsx`
- 格式化：`AGENTS.md`

- [ ] **步骤 1：重现当前失败**

运行：

```powershell
deno task check
deno task build
```

预期：来自宽泛 `deno check` 的格式或类型错误，以及 `vite: command not found`。

- [ ] **步骤 2：隔离应用类型检查**

将应用检查更改为：

```json
"check": "deno fmt --check . && deno lint . && deno check main.ts"
```

- [ ] **步骤 3：通过 Deno 显式启动 Vite**

使用：

```json
"dev": "deno run -A npm:vite@^7.1.3",
"build": "deno run -A npm:vite@^7.1.3 build"
```

- [ ] **步骤 4：修复剩余的应用类型错误**

为条码扫描器接收到的样品集合提供显式样品类型，以便推断渲染回调参数。

- [ ] **步骤 5：格式化并验证**

运行：

```powershell
deno fmt
deno task check
deno task build
```

预期：所有命令成功退出。

- [ ] **步骤 6：提交**

```powershell
git add AGENTS.md deno.json islands/BarcodeScanner.tsx deno.lock
git commit -m "build: restore application quality gates"
```

### 任务 2：隔离的 PostgreSQL 集成基线

**文件：**

- 创建：`docker-compose.test.yml`
- 修改：`deno.json`
- 如果重现的失败需要则修改：`tests/integration/portal-order-flow.test.ts`

- [ ] **步骤 1：添加隔离的数据库服务**

创建 PostgreSQL 18 服务，数据库/用户/密码为 `sams_test`，主机端口 `55432`，使用
`pg_isready` 的健康检查，以及命名的 test-data 卷。

- [ ] **步骤 2：添加专注的集成任务**

添加：

```json
"test:integration": "deno test -A tests/integration"
```

保留 `test` 作为仓库范围的 Deno 测试命令以保持兼容性。

- [ ] **步骤 3：启动数据库并应用迁移**

运行：

```powershell
docker compose -f docker-compose.test.yml up -d
$env:DATABASE_URL = "postgres://sams_test:sams_test@localhost:55432/sams_test"
deno task migrate
deno task migrate:status
```

预期：迁移 `001` 到 `009` 已应用。

- [ ] **步骤 4：运行集成测试**

运行：

```powershell
deno task test:integration
```

预期：portal
提交/撤销/收货边界测试通过。如果失败，仅修复重现的数据库或清理缺陷并重新运行。

- [ ] **步骤 5：提交**

```powershell
git add docker-compose.test.yml deno.json deno.lock tests/integration
git commit -m "test: add isolated postgres integration baseline"
```

### 任务 3：Playwright 发现和 E2E 基线

**文件：**

- 修改：`deno.json`
- 修改：`playwright.config.ts`
- 如果重现失败则修改：`tests/e2e/**/*.spec.ts`
- 如果重现失败则修改：`tests/pages/*.ts`

- [ ] **步骤 1：添加 Playwright 发现门禁**

添加：

```json
"e2e:list": "deno run -A --node-modules-dir=auto npm:@playwright/test@^1.52.0 test --list"
```

在 `e2e` 和 `e2e:install` 中固定相同的 Playwright 版本范围。

- [ ] **步骤 2：验证配置和测试发现**

运行：

```powershell
deno task e2e:list
```

预期：列出四个 E2E 测试，无配置或导入错误。

- [ ] **步骤 3：按需安装 Chromium**

运行：

```powershell
deno task e2e:install
```

- [ ] **步骤 4：对隔离数据库运行 E2E**

在测试 `DATABASE_URL` 仍设置的情况下，运行：

```powershell
deno task e2e
```

预期：认证和 portal Sanger 工作流通过。仅修复此运行重现的失败。

- [ ] **步骤 5：提交**

```powershell
git add deno.json deno.lock playwright.config.ts tests/e2e tests/pages
git commit -m "test: stabilize playwright e2e baseline"
```

### 任务 4：最终验证

**文件：**

- 仅修改新验证失败所需的文件。

- [ ] **步骤 1：运行每个仓库门禁**

```powershell
deno fmt
deno task check
deno task build
deno task migrate:status
deno task test:integration
deno task e2e:list
deno task e2e
```

- [ ] **步骤 2：审查仓库状态**

```powershell
git status --short
git log -5 --oneline
```

预期：只有有意未提交的生成产物可能残留，且必须被忽略或排除在提交之外。

- [ ] **步骤 3：提交任何仅验证的修正**

使用描述实际修正的精确范围消息。不要创建空的完成提交。
