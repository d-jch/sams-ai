# Fresh 文档现代化设计

## 目的

根据 `/home/djch/projects/fresh/docs/latest` 中的 Fresh
文档，以实用、可验证的变更集对 SAMS 进行现代化。工作应改善 Fresh 2
对齐、导航行为、元数据、安全头和测试覆盖，而不机械地复制不适合应用的示例。

项目已采用 Fresh 2 模式：`App<State>`、来自 `utils.ts` 的共享 `define`
辅助函数、Vite、`client.ts`、路由组、布局、`page()`、`app.onError()`、`app.notFound()`、`staticFiles()`
和 `csrf()` 均已存在。此设计建立在这些基础之上。

## 文档覆盖

审查涵盖 `/home/djch/projects/fresh/docs/latest` 下的每个 Markdown 文档：

- 入门和开始：应用形状、路径别名、路由、island。
- 概念：应用、架构、上下文、路由、文件路由、中间件、island、信号、数据获取、布局、静态文件。
- 高级：应用包装器、define
  辅助函数、环境变量、错误处理、表单、head、布局、OpenTelemetry、partials、序列化、故障排除、视图过渡、Vite、WebSockets、API
  参考、构建器。
- 插件：CSRF、CSP、CORS、IP 过滤、尾部斜杠。
- 部署：生产构建、Deno Deploy、Docker、Cloudflare Workers、Deno Compile。
- 测试：中间件、应用包装器、布局、路由处理器和 island 测试。
- 示例：活跃链接、API 路由、常见模式、会话管理、island
  间共享状态、daisyUI、Markdown、原始 HTML 渲染。
- 贡献文档被视为仅流程文档，不需要应用更改。

## 目标

1. 使全局导航正确使用 Fresh partials，并在改善应用 shell
   体验的地方启用视图过渡。
2. 使用 Fresh 的尾部斜杠中间件规范化 URL 处理。
3. 使用 Fresh 的 `Head` 支持添加页面元数据，使核心页面拥有有用的浏览器标题。
4. 使用 Fresh 的 CSP 中间件改进安全头，配置匹配当前应用，包括内联样式和 Google
   Fonts。
5. 通过使允许的来源可配置来保持 CSRF 保护对生产友好。
6. 为 Fresh 包装器、中间件和路由行为添加易于使用 Deno 运行的专注测试。
7. 在官方文档暴露项目特定差距的地方记录部署和环境假设。

## 非目标

- 不引入 WebSockets、Markdown 渲染、daisyUI、Cloudflare Workers、Deno
  Compile、OpenTelemetry 或 IP 过滤，除非 SAMS 工作流需要。
- 不将每个 `handler` 导出重命名为 `handlers`；当前 Fresh 2
  设置类型检查正常且可用。
- 不替换数据库/领域层或更改 SQL 访问模式。
- 不在没有明确 Fresh 特定收益的情况下进行广泛的路由或组件目录变动。
- 不覆盖或回退现有的未提交工作。

## 拟议变更

### 应用包装器和 Partials

`routes/_app.tsx` 应从 `fresh/runtime` 导入 `Partial`，保留全局 HTML shell，并将
`<Component />` 包装在 `<Partial name="body">` 中。body 应保留 `f-client-nav`
并添加 `f-view-transition`。

这将现有客户端导航与 Fresh 的 partials 模型对齐。没有命名的 partial 边界，Fresh
仍可以获取页面，但无法执行文档中描述的更有针对性的 partial 替换。

### 路由级 Partial 优化

全局 body partial
就位后，高流量导航链接可以仅在目标页面有稳定内容边界且优化路由能避免有意义的重复渲染时使用
`f-partial`。

初始候选：

- Dashboard 列表/详情流程：样品、订单、客户。
- Portal 订单列表/详情/新订单流程。

应选择性执行。如果页面需要近乎重复的 partial 路由而节省很少，则通过 body partial
保留全页 partial 导航。

### URL 规范化

`main.ts` 应在文件系统路由注册之前导入并应用
`trailingSlashes("never")`。应放在静态文件服务之后、有状态请求中间件之前，但必须在路由处理之前。

这为路由匹配、导航状态和共享链接提供规范路径。

### 安全头

`main.ts` 应添加 Fresh 的 `csp()`
中间件。首次实现应匹配当前应用，而不是强制理想策略：

- 允许同源应用脚本和样式。
- 允许 Fresh 生成的内联脚本/样式需求。
- 允许 `https://fonts.googleapis.com` 用于样式表。
- 允许 `https://fonts.gstatic.com` 用于字体。
- 允许同源图片加 data URL（如果当前图标或生成的资产需要）。

如果严格 nonce 模式与现有内联样式冲突，使用显式 CSP
保留当前行为，同时仍缩小资源来源。

CSRF 应保持启用。生产来源应通过环境变量（如
`CSRF_ORIGINS`）可配置，保留开发默认值用于本地 Vite 端口。

### Head 元数据

使用 `fresh/runtime` 的 `Head`
为核心路由添加页面级标题。从用户最常看到的页面开始：

- `/`、`/login`、`/register`
- `/samples`、`/orders`、`/customers`
- `/portal`、`/portal/my-orders`、`/portal/my-orders/new`、`/portal/profile`
- 订单和样品的详情页，标题可包含稳定标识符。

默认标题保留在 `_app.tsx` 中。页面标题通过 Fresh 的 head 去重行为覆盖它。

### 表单和数据获取

现有表单处理器已使用 `ctx.req.formData()`
和服务端验证。现代化不应将服务端优先的表单转换为仅客户端的 island。POST
成功且用户不应在刷新时重新提交时，优先使用 `303`
重定向。验证失败时，返回带类型化数据的 `page()` 并保留用户输入的非敏感字段。

密码字段和其他密钥不得通过 `page()` 数据回显。

### Island 和序列化

将 island 限制在客户端交互：

- 文件上传按钮。
- 条码打印和扫描。
- Sanger 反应编辑。
- 删除/返回操作按钮。
- 注册表单交互（如果能显著改善用户体验）。

不要将函数、类实例、流、Promise 或大型领域对象传入 island。优先使用 ID
和小型纯数据 props。路由本地 `(_islands)` 文件夹仅在 island
特定于一个路由区域且移动它能减少顶层混乱而不创建令人困惑的导入路径时使用。

### 静态文件和资产

将导入的 CSS 保留在 `assets/styles.css` 和 `client.ts` 中。将 URL 寻址的
favicon、manifest 和 logo 保留在 `static/` 中。

静态资产使用根相对 URL。如果长期静态资产从页面链接且会受益于缓存破坏 URL，使用
`fresh/runtime` 的 `asset()`。

图像优化插件不在范围内，除非应用引入大型照片资产。

### 测试

基于 Fresh 测试文档添加专注测试：

- 应用包装器测试：验证语言、默认标题、客户端导航属性和 body partial 输出。
- 中间件测试：通过 `App<State>().handler()` 风格测试验证请求 ID
  头和尾部斜杠重定向行为。
- 路由处理器冒烟测试：针对代表性 API 和页面路由，无需完整数据库即可执行处理器。

现有单元、集成和 E2E 测试仍是主要回归套件。如果路由导航行为发生变化，为
dashboard 和 portal 导航添加或更新 Playwright 覆盖。

## 风险

- CSP 如果太严格，可能破坏字体、内联样式、island hydration
  或文件上传流程。从匹配当前资源使用的策略开始，在浏览器/E2E 中验证后再收紧。
- `f-view-transition` 可能暴露视觉布局问题。如果导致不协调的过渡，应易于禁用。
- `trailingSlashes("never")` 为带斜杠后缀的 URL 引入重定向。应检查 API
  客户端是否使用尾部斜杠。
- Partial 路由如果过度使用会增加维护开销。仅在消除有意义的重复渲染时使用。
- 工作树已有脏状态。必须逐文件审查更改，避免回退不相关的用户工作。

## 验证

实现后运行：

```bash
deno fmt
deno task check
deno task test
```

如果导航、portal 表单、登录/登出或上传流程被触及，运行相关 E2E 测试：

```bash
deno task e2e
```

手动浏览器验证应覆盖：

- Dashboard 列表和详情页之间的导航。
- Portal 导航和订单提交。
- 登录、注册和登出。
- 如果文件上传和条码打印/扫描流程的页面受影响，验证其功能。
- 浏览器控制台中的 CSP 或 hydration 错误。

## 实现顺序

1. 添加应用包装器 partials 和视图过渡。
2. 添加尾部斜杠规范化和 CSRF 来源配置。
3. 添加与当前资源兼容的 CSP 指令。
4. 为核心路由添加页面级 `Head` 元数据。
5. 添加或更新 Fresh 专注的测试。
6. 仅在全局 partial shell 稳定后评估有针对性的 `f-partial` 路由。
7. 更新文档或 `.env.example` 以记录新环境变量和部署假设。
