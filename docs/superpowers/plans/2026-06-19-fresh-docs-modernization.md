# Fresh 文档现代化实现计划

> **致 AI 工作者：** 必需子技能：使用
> superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans
> 逐任务实施此计划。步骤使用复选框 (`- [ ]`) 语法进行跟踪。

**目标：** 实现
`docs/superpowers/specs/2026-06-19-fresh-docs-modernization-design.md` 中的
Fresh 现代化设计。

**架构：** 保留现有 Fresh 2
应用结构，添加小型可测试的安全配置辅助函数。在应用包装器和核心路由中应用渲染变更，然后通过
Deno 测试和项目检查验证。

**技术栈：** Fresh 2、Deno、Preact、Vite、Deno 测试运行器。

---

## 文件

- 修改：`main.ts` 用于 Fresh 中间件导入和中间件注册。
- 修改：`routes/_app.tsx` 用于视图过渡支持。
- 修改：选定的核心路由文件用于 `Head` 标题。
- 创建：`lib/http/security.ts` 用于 CSRF 来源和 CSP 配置辅助函数。
- 创建：`tests/unit/fresh-security.test.ts` 用于安全辅助函数测试。
- 创建：`tests/unit/fresh-app-wrapper.test.tsx` 用于应用包装器渲染。
- 修改：`.env.example` 用于新的生产 CSRF 来源配置。

## 任务

### 任务 1：安全配置辅助函数

- [x] 添加开发 CSRF 默认值、生产 `CSRF_ORIGINS` 解析和 CSP 指令的失败测试。
- [x] 运行 `deno test -A tests/unit/fresh-security.test.ts` 并确认辅助函数缺失。
- [x] 创建包含 `csrfOriginsForEnv()` 和 `freshCspDirectives()` 的
      `lib/http/security.ts`。
- [x] 运行单元测试并确认通过。

### 任务 2：Fresh 中间件注册

- [x] 在不导入 `main.ts` 数据库启动路径的情况下，添加中间件级测试覆盖。
- [x] 更新 `main.ts` 以导入 `csp` 和 `trailingSlashes`，注册
      `trailingSlashes("never")`，注册
      `csp({ csp: freshCspDirectives() })`，并使用 `csrfOriginsForEnv()`。
- [x] 运行 `deno fmt` 和 `deno task check`。

### 任务 3：应用包装器 Partial 和视图过渡

- [x] 添加或更新应用包装器渲染测试，期望
      `lang="zh-CN"`、`f-client-nav`、`f-view-transition` 和 body partial 标记。
- [x] 运行包装器测试并确认因缺少视图过渡属性而失败。
- [x] 更新 `routes/_app.tsx` 以添加 `f-view-transition`。
- [x] 运行包装器测试并确认通过。

### 任务 4：页面级 Head 元数据

- [x] 为核心页面添加 `Head` 标题：首页、登录、注册、样品、订单、客户、portal
      首页、portal 订单列表、portal 新订单、portal 个人资料和代表性详情页。
- [x] 在 `_app.tsx` 中保留默认标题。
- [x] 运行 `deno fmt` 和 `deno task check`。

### 任务 5：环境文档和验证

- [x] 将 `CSRF_ORIGINS` 添加到 `.env.example`。
- [x] 运行 `deno fmt`。
- [x] 运行 `deno task check`。
- [x] 运行 `deno task test`。
- [x] 审查 `git diff` 以确保仅更改了有意的文件，且未回退或暂存不相关的脏工作。
