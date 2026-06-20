# 开发基线设计

## 目标

在添加更多 SAMS
业务功能之前，恢复可重复的开发基线。开发者应能够使用文档化的命令进行格式化、lint、类型检查、构建、迁移、运行集成测试和运行浏览器测试。

## 边界

- 生产类型检查遵循 `main.ts` 及其应用依赖图。Playwright 文件不是生产依赖。
- Playwright 仍然是仅开发的 E2E 运行器，在测试列出或执行时验证自身配置。
- PostgreSQL 测试使用专用主机端口上的隔离 Docker 数据库。
- 现有 portal 行为保持不变。此周期修复工具和测试可靠性，而非业务工作流。
- 生成的报告、本地设置和数据库数据不提交。

## 任务模型

`deno task check` 是快速应用质量门禁：

1. `deno fmt --check .`
2. `deno lint .`
3. `deno check main.ts`

单独的任务覆盖较慢或环境依赖的门禁：

- `deno task build` 构建 Fresh/Vite 资产。
- `deno task test:integration` 运行 PostgreSQL 集成测试。
- `deno task e2e:list` 验证 Playwright 发现和配置。
- `deno task e2e` 运行浏览器测试。

Vite 和 Playwright 命令通过 Deno npm
说明符显式启动，因此不依赖全局可用的包二进制文件。

## 测试数据库

`docker-compose.test.yml` 定义 PostgreSQL 18，包含：

- 仓库特定的容器名称；
- 仅测试使用的数据库和凭据；
- 不与默认本地 PostgreSQL 服务器冲突的主机端口；
- 健康检查；
- 可独立移除的命名卷。

命令将 `DATABASE_URL` 显式传递给迁移、种子数据、集成测试和 Playwright 的 Web
服务器。应用绝不能静默地将 E2E 指向开发者的正常数据库。

## 验证

只有当这些命令从全新 shell 通过时，基线才算完成：

```powershell
deno fmt
deno task check
deno task build
docker compose -f docker-compose.test.yml up -d
$env:DATABASE_URL = "postgres://sams_test:sams_test@localhost:55432/sams_test"
deno task migrate
deno task test:integration
deno task e2e:list
deno task e2e
```

由应用行为导致的数据库依赖失败必须在此周期内修复。新产品行为被推迟。
