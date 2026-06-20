执行错误 — 所需数据。以下是全面审计：

---

# SAMS 前端 UI 审计

## 1. UI / Island 组件图

### 组件（服务端渲染，无客户端 JS）

| 组件            | 文件                           | 使用者                                                 |
| --------------- | ------------------------------ | ------------------------------------------------------ |
| `BarcodeLabel`  | `components/BarcodeLabel.tsx`  | _未被任何路由导入 — 死代码？_                          |
| `Pagination`    | `components/Pagination.tsx`    | `admin/users`、`samples`、`orders`、`customers` 索引页 |
| `PortalSidebar` | `components/PortalSidebar.tsx` | `routes/portal/_layout.tsx`                            |
| `Sidebar`       | `components/Sidebar.tsx`       | `routes/(dashboard)/_layout.tsx`                       |
| `StatusBadge`   | `components/StatusBadge.tsx`   | `samples`、`orders`、`portal/my-orders` 详情/索引页    |

### Island 组件（客户端水合，交互式）

| Island 组件            | 文件                               | 导入者                                                                |
| ---------------------- | ---------------------------------- | --------------------------------------------------------------------- |
| `BarcodePrint`         | `islands/BarcodePrint.tsx`         | `orders/[id]/index.tsx`、`samples/[id]/index.tsx`                     |
| `BarcodeScanner`       | `islands/BarcodeScanner.tsx`       | `samples/receive.tsx`                                                 |
| `OrderDeleteButton`    | `islands/OrderDeleteButton.tsx`    | `portal/my-orders/[id].tsx`                                           |
| `OrderReturnButton`    | `islands/OrderReturnButton.tsx`    | `orders/[id]/index.tsx`                                               |
| `ReactionUploadButton` | `islands/ReactionUploadButton.tsx` | `orders/[id]/index.tsx`                                               |
| `RegistrationForm`     | `islands/RegistrationForm.tsx`     | `(auth)/register.tsx`                                                 |
| `ResultUpload`         | `islands/ResultUpload.tsx`         | _未被任何路由导入 — 死代码？_                                         |
| `SangerReactionTable`  | `islands/SangerReactionTable.tsx`  | `portal/my-orders/new.tsx`                                            |
| `ThemeToggle`          | `islands/ThemeToggle.tsx`          | `Sidebar`、`PortalSidebar`、`(auth)/login.tsx`、`(auth)/register.tsx` |

### 静态资源

| 文件                   | 用途                                                                           |
| ---------------------- | ------------------------------------------------------------------------------ |
| `static/theme-init.js` | 防止 FOUC：在水合前读取 `localStorage.theme`                                   |
| `assets/styles.css`    | Tailwind + DaisyUI 配置，自定义 `.logo-mark`、`.status-dot`、`.gradient-title` |

---

## 2. Fresh Island 组件正确性

### ✅ 正确模式

- **ThemeToggle**（`islands/ThemeToggle.tsx`）：正确使用 `useSignal`
  进行响应式状态，`useEffect` 进行 DOM
  同步。导入到服务端组件（`Sidebar`、`PortalSidebar`）和认证页面 — 正确的 Fresh
  Island 组件用法。
- **SangerReactionTable**（`islands/SangerReactionTable.tsx`）：使用
  `useState` + `useRef` 模式桥接表单提交事件与当前 React 状态。附加到父 `<form>`
  的 submit 事件的 `useEffect` 是拦截服务端表单提交的有效模式。
- **RegistrationForm**（`islands/RegistrationForm.tsx`）：纯 Island
  组件，具有本地密码状态，无外部依赖。正确。

### ⚠️ 潜在问题

1. **`BarcodeLabel` 使用 hooks 但不是 Island
   组件**（`components/BarcodeLabel.tsx:1,22`）：使用 `useRef` 和 `useEffect`
   但位于 `components/` 而非 `islands/`。Fresh 不会在客户端水合 — 渲染 SVG
   条码的 `useEffect`
   永远不会运行。**然而**，此组件似乎是死代码（未被任何路由导入），所以目前可能无关紧要。

2. **`ResultUpload`
   似乎未使用**（`islands/ResultUpload.tsx`）：未被任何路由文件导入。可能是死代码或计划未来使用。

3. **`BarcodeLabel`
   似乎未使用**（`components/BarcodeLabel.tsx`）：未被任何路由文件导入。`BarcodePrint`（Island
   组件）改为内联处理条码渲染。

---

## 3. 可访问性风险

### 🔴 关键

| 问题                                       | 文件:行                                                                | 详情                                                                                                                                                 |
| ------------------------------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **条码输入无标签**                         | `islands/BarcodeScanner.tsx:115-126`                                   | 条码文本输入通过 `<span class="label-text">条码</span>` 有可见标签，但使用了没有 `for` 属性连接到输入 `id` 的 `<label>` 包装器。输入没有 `id` 属性。 |
| **打印按钮无 ARIA**                        | `islands/BarcodePrint.tsx:64`                                          | `<button>` 无 `aria-label`；屏幕阅读器只听到中文文本（这没问题），但内部的 SVG 图标无 `aria-hidden="true"`。                                         |
| **破坏性操作使用 `confirm()` / `alert()`** | `islands/OrderDeleteButton.tsx:11`、`islands/OrderReturnButton.tsx:12` | 使用浏览器原生 `confirm()` 和 `alert()`，不可访问 — 无焦点陷阱，无屏幕阅读器对对话框目的的播报。                                                     |
| **删除按钮使用裸 "✕"**                     | `islands/ResultUpload.tsx:213`                                         | 删除按钮渲染 `✕` 无 `aria-label`。屏幕阅读器播报"乘号"或无内容。                                                                                     |

### 🟡 中等

| 问题                                       | 文件:行                                                                      | 详情                                                                                                                         |
| ------------------------------------------ | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **隐藏文件输入无 ARIA**                    | `islands/ReactionUploadButton.tsx:45-52`、`islands/ResultUpload.tsx:112-133` | 编程创建的 `<input type="file">` 元素从未连接到有标签的触发按钮。触发按钮显示"上传"但无 `aria-haspopup` 或 `aria-controls`。 |
| **内联样式覆盖主题**                       | `islands/BarcodeScanner.tsx:105,169,175`                                     | 使用 `style="color: var(--muted)"` 和 `style="background: linear-gradient(..."` 可能不正确尊重深色/浅色主题令牌。            |
| **无跳转到内容链接**                       | `components/Sidebar.tsx`、`components/PortalSidebar.tsx`                     | 两个侧边栏布局都不提供跳转导航链接。                                                                                         |
| **`<table>` 在 BarcodeScanner 中缺少标题** | `islands/BarcodeScanner.tsx:285`                                             | 数据表无 `<caption>` 或屏幕阅读器的 `aria-label`。                                                                           |

### 🟢 良好

- `RegistrationForm`（`islands/RegistrationForm.tsx:79-80,88`）：正确使用
  `aria-invalid`、`aria-describedby` 和 `aria-live="polite"` 进行密码确认反馈。
- `SangerReactionTable`（`islands/SangerReactionTable.tsx:529`）：删除按钮有
  `aria-label={`删除反应 ${index + 1}`}`。

---

## 4. 状态 / 水合风险

### 🔴 主题切换闪烁错误主题

**文件：** `static/theme-init.js`、`islands/ThemeToggle.tsx:5-11`

`theme-init.js` 读取 `localStorage.getItem("theme")` 并在 `<html>` 上设置
`data-theme`。但 `ThemeToggle` 通过 `useSignal(false)` 将 `isLight` 初始化为
`false`（深色），然后在 `useEffect` 中从 DOM 同步。在 HTML 解析和 Island
组件水合之间的短暂窗口中，切换复选框是**未选中**（深色），无论实际主题如何。如果用户存储的偏好是
`light`，在水合完成前存在可见的复选框状态不匹配。

**风险：** 低严重性 — 主题本身是正确的（由 `theme-init.js`
设置），只有切换图标瞬间错误。

### 🟡 Signal vs. useState 混用

`BarcodeScanner`（`islands/BarcodeScanner.tsx:1,16-20`）使用 `@preact/signals`
的 `useSignal`，而
`OrderDeleteButton`、`OrderReturnButton`、`ReactionUploadButton`、`ResultUpload`、`SangerReactionTable`
都使用 `useState`。这在功能上没问题但造成不一致 —
如果团队统一使用一种模式，需要迁移工作。

### 🟡 SangerReactionTable 基于 Ref 的状态同步

**文件：** `islands/SangerReactionTable.tsx:217-248`

组件在每次渲染时使用 `rowsRef.current = rows`，并在通过 `useEffect`
附加的表单提交处理器中从 `rowsRef.current`
读取。这是对事件监听器中陈旧闭包的正确解决方法，但很脆弱 — 如果 `useEffect`
依赖数组被更改，ref 可能变得陈旧。

### 🟡 无错误边界

没有 Island 组件有错误边界。如果 `BarcodeScanner` 的 `fetch`
抛出未处理错误（如网络断开），组件在 `try/catch` 中静默捕获，但任何 Island
组件中的渲染错误会崩溃整个页面。

---

## 5. 测试覆盖缺口

### 单元测试

| 已覆盖               | 文件                                    |
| -------------------- | --------------------------------------- |
| 认证访问路由         | `tests/unit/auth-access.test.ts`        |
| 应用包装器 HTML 外壳 | `tests/unit/fresh-app-wrapper.test.tsx` |
| CSRF/CSP 安全配置    | `tests/unit/fresh-security.test.ts`     |
| Sanger 反应过滤      | `tests/unit/sanger-reactions.test.ts`   |

| **未覆盖**                                              | 风险                                                       |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `StatusBadge` — 未知状态回退                            | `components/StatusBadge.tsx:31` 返回原始状态字符串；无测试 |
| `Pagination` — 带现有查询参数的 URL 构造                | `components/Pagination.tsx:10`                             |
| `BarcodeScanner` — API 错误处理、接收流程               | 无单元测试                                                 |
| `SangerReactionTable` — `parseOrderXlsx`、`validateRow` | Excel 解析器或行验证器无单元测试                           |
| `RegistrationForm` — 密码匹配逻辑                       | 无单元测试（仅 E2E）                                       |

### E2E 测试

| 已覆盖                           | 文件                                    |
| -------------------------------- | --------------------------------------- |
| 登录流程（成功、失败、速率限制） | `tests/e2e/auth/login.spec.ts`          |
| 登出流程                         | `tests/e2e/auth/logout.spec.ts`         |
| 注册流程                         | `tests/e2e/auth/register.spec.ts`       |
| Portal Sanger 订单生命周期       | `tests/e2e/portal/sanger-order.spec.ts` |

| **未覆盖**                                                                                                            | 风险                    |
| --------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **所有 Dashboard 路由**（`/samples`、`/orders`、`/customers`、`/equipment`、`/reagents`、`/reports`、`/admin/users`） | 🔴 完全无 E2E 覆盖      |
| **BarcodeScanner**（`/samples/receive`）                                                                              | 🔴 核心接收工作流无 E2E |
| **BarcodePrint**                                                                                                      | 无 E2E                  |
| **OrderReturnButton**                                                                                                 | 员工退回流程无 E2E      |
| **ThemeToggle** 跨导航持久性                                                                                          | 无 E2E                  |
| **Pagination** 导航                                                                                                   | 无 E2E                  |
| **Portal 个人资料页**                                                                                                 | 无 E2E                  |

---

## 6. 不稳定 E2E 风险

### 🔴 页面对象选择器不匹配（测试将失败）

**文件：** `tests/pages/LoginPage.ts:15`、`tests/pages/RegisterPage.ts:25`

两个页面对象通过 `.sams-alert-error` 定位错误提示：

```ts
this.errorAlert = page.locator(".sams-alert-error");
```

但实际路由使用 `alert alert-error` 类渲染错误：

```tsx
// routes/(auth)/login.tsx:131
<div class="alert alert-error mb-5">
```

**影响：** 每个断言 `loginPage.errorAlert` 或 `registerPage.errorAlert`
可见性的测试都会失败，因为选择器永远不匹配。包括：

- `login.spec.ts` — "shows error on wrong credentials"（第 25 行）
- `login.spec.ts` — "rate limit shows retry message"（第 51 行）
- `register.spec.ts` — "preserves non-sensitive fields when email is taken"（第
  54 行）

**这是一个阻塞 bug — 这些测试无法按编写方式通过。**

### 🟡 已弃用的 Playwright API

**文件：** `tests/pages/LoginPage.ts:26-29`、`tests/pages/RegisterPage.ts:40-43`

两者都使用 `page.waitForNavigation({ waitUntil: "load" })`，在 Playwright ≥1.44
中已弃用。应改用 `page.waitForURL()` 或 `page.waitForLoadState()`。

### 🟡 速率限制测试脆弱性

**文件：** `tests/e2e/auth/login.spec.ts:44-52`

测试进行 11 次登录尝试以触发速率限制。如果 `lib/auth/ratelimit.ts`
中的速率限制阈值更改，此测试会静默失败（永远达不到断言）。此外，`loginPage.goto()`
在循环内调用，增加了导航时序变异性。

### 🟡 Sanger 订单 E2E — 网络空闲等待

**文件：** `tests/e2e/portal/sanger-order.spec.ts:31`

使用 `await page.waitForLoadState("networkidle")`，本质上不稳定 — 任何滞留的
WebSocket 或分析 ping 都可能导致超时。

### 🟡 Sanger 订单 E2E — 基于时间戳的邮箱

**文件：** `tests/e2e/portal/sanger-order.spec.ts:8`

使用 `` `portal_${Date.now()}@test.example.com` ``
进行注册。如果两个测试并行运行（配置允许本地
`workers: 2`），它们可能在相同时间戳上冲突。

---

## 7. 重复 UI 模式

### 🔴 侧边栏重复

**文件：** `components/Sidebar.tsx`（279
行）、`components/PortalSidebar.tsx`（202 行）

这些约 80% 结构相同：

- 相同的抽屉模式（`<div class="drawer lg:drawer-open">`）
- 相同的带汉堡菜单的移动端顶部栏
- 相同的 logo 区域
- 相同的导航 `<ul class="menu menu-sm">` 带活跃检测
- 相同的系统状态页脚带 `ThemeToggle`
- 相同的用户信息区域带头像和登出

**差异：** `Sidebar` 按 `hasPermission` 过滤导航项；`PortalSidebar`
有硬编码项。`Sidebar` 显示"LAB MANAGEMENT"副标题；`PortalSidebar`
显示"客户门户"。头像样式略有不同。

**建议：** 提取共享的 `<AppSidebar>` 组件，接受 `navItems`、`subtitle` 和
`variant` props。

### 🟡 确认按钮模式

**文件：** `islands/OrderDeleteButton.tsx`（47
行）、`islands/OrderReturnButton.tsx`（51 行）

几乎相同的结构：

- `useState(false)` 用于加载状态
- `confirm()` 对话框
- `fetch` POST 到 API 端点
- 错误时 `alert()`
- 成功时 `globalThis.location.href` 重定向
- 相同的按钮渲染带加载文本

**建议：** 提取 `<ConfirmActionButton>` Island
组件：`<ConfirmActionButton label="删除订单" loadingLabel="删除中…" confirmMessage="..." api="/api/v1/..." redirect="/orders" variant="error" />`。

### 🟡 文件上传模式

**文件：**
`islands/ReactionUploadButton.tsx`、`islands/ResultUpload.tsx:112-133`

两者都编程创建隐藏的 `<input type="file">`，附加 `onchange`，调用
`input.click()`，然后通过 `FormData` 上传到
`/api/v1/orders/${orderId}/results/upload`。

**建议：** 提取 `useFileUpload(apiUrl, acceptMap)` hook。

### 🟡 内联条码渲染

**文件：** `components/BarcodeLabel.tsx:25`（使用
`renderBarcodeSVG`）、`islands/BarcodePrint.tsx:21`（也使用 `renderBarcodeSVG`）

两者都导入并使用相同默认尺寸（280×80）和相同 `showSuffix` 逻辑调用
`renderBarcodeSVG`。`BarcodeLabel` 未使用 — `BarcodePrint` 内联重复了其逻辑。

---

## 8. 前 10 个重构候选

| #  | 优先级    | 发现                                                                     | 文件                                                                                                  | 影响                   |
| -- | --------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ---------------------- |
| 1  | 🔴 **P0** | **修复页面对象选择器** — `.sams-alert-error` 不匹配 `.alert.alert-error` | `tests/pages/LoginPage.ts:15`、`tests/pages/RegisterPage.ts:25`                                       | 3+ E2E 测试保证失败    |
| 2  | 🔴 **P0** | **删除死代码** — `BarcodeLabel.tsx` 和 `ResultUpload.tsx` 未使用         | `components/BarcodeLabel.tsx`、`islands/ResultUpload.tsx`                                             | 困惑贡献者，增加包体积 |
| 3  | 🟡 **P1** | **合并 Sidebar + PortalSidebar** 为可配置组件                            | `components/Sidebar.tsx`、`components/PortalSidebar.tsx`                                              | 消除约 200 行重复      |
| 4  | 🟡 **P1** | **添加 ARIA 属性** 到 BarcodeScanner、BarcodePrint、ResultUpload         | `islands/BarcodeScanner.tsx`、`islands/BarcodePrint.tsx`、`islands/ResultUpload.tsx`                  | 可访问性合规           |
| 5  | 🟡 **P1** | **提取 `ConfirmActionButton`** Island 组件                               | `islands/OrderDeleteButton.tsx`、`islands/OrderReturnButton.tsx`                                      | 约 60 行重复，支持复用 |
| 6  | 🟡 **P1** | **为 Dashboard 路由添加 E2E 测试**                                       | `tests/e2e/`                                                                                          | 7 个路由组零覆盖       |
| 7  | 🟡 **P2** | **替换 `confirm()`/`alert()`** 为可访问的模态对话框                      | `islands/OrderDeleteButton.tsx:11`、`islands/OrderReturnButton.tsx:12`、`islands/ResultUpload.tsx:88` | 可访问性、用户体验     |
| 8  | 🟡 **P2** | **提取文件上传 hook** 从 ReactionUploadButton + ResultUpload             | `islands/ReactionUploadButton.tsx`、`islands/ResultUpload.tsx`                                        | 代码复用、可测试性     |
| 9  | 🟡 **P2** | **修复 ThemeToggle 水合不匹配** — 从 DOM 同步初始信号                    | `islands/ThemeToggle.tsx:5`                                                                           | 消除瞬间图标闪烁       |
| 10 | 🟢 **P3** | **统一信号 vs. useState** 跨 Island 组件                                 | 所有 Island 组件                                                                                      | 代码一致性             |

---

## 9. 需要的测试

### 单元测试（高优先级）

| 测试                                 | 目标文件                          | 验证内容                             |
| ------------------------------------ | --------------------------------- | ------------------------------------ |
| `StatusBadge` 未知状态               | `components/StatusBadge.tsx`      | 回退到 `badge-ghost` 带原始状态标签  |
| `Pagination` URL 构造                | `components/Pagination.tsx`       | 正确的 `?` vs `&` 分隔符，正确的页码 |
| `SangerReactionTable.validateRow`    | `islands/SangerReactionTable.tsx` | 严格 vs 草稿验证，格式检查           |
| `SangerReactionTable.parseOrderXlsx` | `islands/SangerReactionTable.tsx` | Excel 解析，共享字符串，过滤         |
| `BarcodeScanner` API 错误处理        | `islands/BarcodeScanner.tsx`      | 网络错误、404、成功接收              |

### E2E 测试（高优先级）

| 测试                | 路由                           | 验证内容                          |
| ------------------- | ------------------------------ | --------------------------------- |
| 样品列表 + 分页     | `/samples`                     | 渲染表格，分页正常                |
| 样品详情 + 条码打印 | `/samples/[id]`                | 显示样品信息，条码打印按钮正常    |
| 条码接收工作流      | `/samples/receive`             | 扫描 → 查找 → 接收 → 出现在列表中 |
| 订单列表 + 状态徽章 | `/orders`                      | 渲染订单，状态徽章正确显示        |
| 订单详情 + 退回     | `/orders/[id]`                 | 员工可以退回订单                  |
| 客户 CRUD           | `/customers`、`/customers/new` | 创建、列出、查看客户              |
| 主题切换持久性      | 任意页面                       | 切换 → 导航 → 主题持久            |
| Portal 订单列表     | `/portal/my-orders`            | 显示订单，提交/撤销/删除按钮      |

### E2E 测试（中优先级）

| 测试            | 路由              | 验证内容             |
| --------------- | ----------------- | -------------------- |
| 设备列表        | `/equipment`      | 渲染无错误           |
| 试剂列表        | `/reagents`       | 渲染无错误           |
| 报告页面        | `/reports`        | 渲染无错误           |
| 管理员用户管理  | `/admin/users`    | 列出、创建、查看用户 |
| Portal 个人资料 | `/portal/profile` | 显示客户信息         |

---

## 10. 阻塞问题总结

1. **`tests/pages/LoginPage.ts:15` 和 `tests/pages/RegisterPage.ts:25`** —
   `.sams-alert-error` 选择器在渲染的 HTML 中不存在。所有断言错误的 E2E
   测试将失败。修复：改为 `.alert.alert-error`。

2. **`components/BarcodeLabel.tsx`** — 使用 `useEffect`/`useRef` 但不是 Island
   组件。如果导入到路由中，条码 SVG
   永远不会在客户端渲染。目前是死代码，但是潜在的正确性 bug。

3. **无 Dashboard E2E 覆盖** — 7
   个路由组（`samples`、`orders`、`customers`、`equipment`、`reagents`、`reports`、`admin/users`）零
   E2E 测试。这些页面的任何回归对 CI 不可见。
