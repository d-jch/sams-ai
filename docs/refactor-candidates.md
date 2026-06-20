# SAMS 重构候选

**日期：** 2026-06-19 **范围：** 全量代码审计中识别的代码质量改进

---

## 1. 提取共享工具函数

### 1.1 `formatDate()` — 在 4 个文件中重复

**当前状态：** 相同的日期格式化逻辑存在于：

- `routes/(dashboard)/samples/[id]/index.tsx`
- `routes/(dashboard)/orders/[id]/index.tsx`
- `routes/portal/my-orders/[id].tsx`
- `routes/portal/my-orders/index.tsx`

**建议修复：** 创建 `lib/format.ts`，包含共享的 `formatDate()` 和
`formatFileSize()`。

```typescript
// lib/format.ts
export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
```

**工作量：** 约 30 分钟 **风险：** 低 — 纯提取，无行为变化

### 1.2 `formatFileSize()` — 在 2 个文件中重复

**当前状态：** 存在于：

- `islands/ResultUpload.tsx`
- `routes/portal/my-orders/[id].tsx`

**建议修复：** 移至 `lib/format.ts`（同 1.1）。

### 1.3 ZIP 构建器 — 在 2 个文件中重复

**当前状态：** 手写的带 CRC32 的 ZIP 构建代码存在于：

- `routes/portal/my-orders/sanger-template.xlsx.ts`（XLSX 模板生成）
- `routes/api/v1/portal/orders/[orderId]/results/download-all.ts`（结果 ZIP
  下载）

**建议修复：** 创建 `lib/zip.ts`，包含共享的 ZIP 构建器。

```typescript
// lib/zip.ts
export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export function buildZip(entries: ZipEntry[]): Uint8Array { ... }
function crc32(data: Uint8Array): number { ... }
```

**工作量：** 约 1 小时 **风险：** 低 — 两种实现均已正常工作

---

## 2. 减少 `any` 类型

### 2.1 领域映射函数

**当前状态：** 整个代码库中有 38 处 `deno-lint-ignore no-explicit-any` 抑制：

- `lib/domain/order.ts` — 12 处（映射器、查询结果）
- `lib/domain/sample.ts` — 8 处
- `lib/domain/customer.ts` — 4 处
- `lib/domain/user.ts` — 3 处
- `lib/domain/result.ts` — 3 处
- 其他文件 — 8 处

**根本原因：** `query<T>()` 从 PostgreSQL 驱动返回 `any[]`。`rowToOrder()`
等映射函数接受 `any` 参数。

**建议修复：** 为每个实体定义显式的行接口：

```typescript
// lib/domain/types.ts — 添加行类型
interface CustomerRow {
  id: string;
  customer_code: string;
  name: string;
  type: string;
  // ... 所有 DB 列
}

interface OrderRow {
  id: string;
  order_code: string;
  customer_id: string;
  status: string;
  // ... 所有 DB 列
}
```

然后为映射函数添加类型： `function rowToCustomer(row: CustomerRow): Customer`。

**工作量：** 约 2-3 小时 **风险：** 低 — 仅类型变更，无运行时行为变化

---

## 3. 拆分大型领域文件

### 3.1 `lib/domain/order.ts` — 872 行

**当前状态：** 包含 CRUD、Portal 订单工作流、Sanger
验证、状态转换和子项管理，全部在一个文件中。

**建议拆分：**

- `lib/domain/order.ts` — 核心 CRUD、状态转换（约 300 行）
- `lib/domain/portal-order.ts` — Portal
  专属工作流：`createPortalSangerOrderWithSamples`、`submitPortalOrder`、`revokePortalOrder`、`deletePortalDraftOrder`、`updatePortalDraftOrder`（约
  350 行）
- `lib/domain/sanger-validation.ts` —
  `validatePortalSangerReactions`、辅助函数（约 200 行）

**工作量：** 约 2 小时 **风险：** 中等 — 导入路径变更，路由需要更新

### 3.2 `lib/domain/sample.ts` — 584 行

**当前状态：** 包含 CRUD、状态转换、流转跟踪、QC 结果和条码查找。

**建议拆分：**

- `lib/domain/sample.ts` — CRUD、状态转换、条码查找（约 300 行）
- `lib/domain/sample-custody.ts` — 流转事件、QC 结果（约 200 行）

**工作量：** 约 1 小时 **风险：** 中等 — 导入路径变更

---

## 4. 安全修复

### 4.1 `BarcodePrint.tsx` 中的 XSS

**文件：** `islands/BarcodePrint.tsx:35-50`

**当前状态：** 使用 `document.write()` 将条码 SVG 注入弹出窗口。如果条码内容包含
HTML 特殊字符（`<`、`>`、`&`），可能执行任意 JavaScript。

**建议修复：** 用 DOM API 替换 `document.write()`：

```typescript
// 替换：
win.document.write(html);

// 使用：
const doc = win.document;
doc.open();
doc.write("<!DOCTYPE html><html><head>...</head><body></body></html>");
doc.close();
const container = doc.getElementById("barcode-container");
// 对用户数据使用 textContent，对结构使用 createElement
```

或者更好的方式：使用 `DOMParser` 或用正确转义的内容构建 SVG 字符串。

**工作量：** 约 30 分钟 **风险：** 低 — 对有效条码行为不变

### 4.2 上传端点的文件大小限制

**文件：** `routes/api/v1/orders/[orderId]/results/upload.ts`

**当前状态：** 无显式文件大小限制。依赖 Fresh 的默认 body parser 限制。

**建议修复：** 在处理前添加大小检查：

```typescript
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
if (file.size > MAX_FILE_SIZE) {
  throw new ValidationError("文件大小超过限制 (50MB)");
}
```

**工作量：** 约 15 分钟 **风险：** 低

### 4.3 会话清理自动化

**文件：** `lib/auth/session.ts:95-109`

**当前状态：** `cleanExpiredSessions()` 存在但从未被自动调用。

**建议修复：** 在 `main.ts` 中添加定期清理：

```typescript
// 在 main.ts 中，应用设置之后
setInterval(() => {
  cleanExpiredSessions().catch(console.error);
}, 60 * 60 * 1000); // 每小时
```

或添加可由 cron 服务调用的专用清理路由。

**工作量：** 约 15 分钟 **风险：** 低

---

## 5. 死代码移除

### 5.1 已确认的死代码

| 文件                           | 行号 | 代码                            | 状态 |
| ------------------------------ | ---- | ------------------------------- | ---- |
| `islands/BarcodeScanner.tsx`   | ~70  | `_updated` 信号已赋值但从未读取 | 移除 |
| `components/PortalSidebar.tsx` | —    | `exact` 变量被引用但未使用      | 移除 |

### 5.2 候选死代码（需人工确认）

| 文件                          | 状态          | 备注                                                                                             |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------------------ |
| `components/BarcodeLabel.tsx` | 存在于工作树  | 未被任何扫描文件导入。可能通过动态导入使用或最近添加。移除前请验证。                             |
| `lib/validation.ts`           | 存在于工作树  | 包含 `required()`、`maxLength()`、`isEmail()`、`oneOf()`。领域文件使用内联验证。确认无路由导入。 |
| `lib/db/create-user.ts`       | 独立 CLI 脚本 | 通过 `deno task create-user` 使用。非死代码 — 保留。                                             |

---

## 6. 测试基础设施改进

### 6.1 添加领域函数单元测试

**当前状态：** 所有领域函数零单元测试。

**建议：** 创建 `tests/unit/domain/`，测试以下内容：

- `customer.ts` — `createCustomer`、`updateCustomer`、`deleteCustomer`
- `order.ts` — `createOrder`、`transitionOrderStatus`、`VALID_ORDER_TRANSITIONS`
- `sample.ts` — `createSample`、`transitionSampleStatus`、`VALID_TRANSITIONS`
- `user.ts` — `createUser`、`toggleUserActive`、`deleteUser`

这些需要模拟 DB 层或使用内存数据库。

**工作量：** 约 4-6 小时 **风险：** 低 — 仅测试，无生产代码变更

### 6.2 添加 Dashboard E2E 测试

**当前状态：** 所有 E2E 测试仅覆盖认证和 Portal。Dashboard E2E 零覆盖。

**建议：** 创建 `tests/e2e/dashboard/`，包含：

- `sample-crud.spec.ts` — 创建、编辑、状态转换
- `order-management.spec.ts` — 创建、确认、完成
- `customer-crud.spec.ts` — 创建、编辑、软删除
- `barcode-receiving.spec.ts` — 扫描和接收样本

**工作量：** 约 4-6 小时 **风险：** 低 — 仅测试

---

## 7. 性能改进

### 7.1 Google Fonts 优化

**文件：** `routes/_app.tsx:7-8`

**当前状态：** 三个 Google Font 字体族通过渲染阻塞的 `<link>`
标签加载（Inter、JetBrains Mono、Sora）。

**建议修复：**

1. 为 `fonts.googleapis.com` 和 `fonts.gstatic.com` 添加 `preconnect` 提示
2. 通过 CSS `@font-face` 覆盖添加 `font-display: swap`
3. 考虑生产环境自托管字体

### 7.2 Island 组件懒加载

**当前状态：** 所有 9 个 Island 组件在每次页面加载时都进行水合，即使不可见。

**建议：** 对重型 Island 组件使用 Fresh 的懒加载：

- `SangerReactionTable.tsx`（544 行，包含 XLSX 解析器）— 仅在订单创建页面需要
- `ResultUpload.tsx`（254 行）— 仅在订单详情页面需要

### 7.3 流式 ZIP 下载

**文件：** `routes/api/v1/portal/orders/[orderId]/results/download-all.ts`

**当前状态：** 所有结果文件在构建 ZIP 前加载到内存。

**建议：** 使用流式 ZIP 构建以减少大结果集的内存占用。

**工作量：** 约 2 小时 **风险：** 中等 — 需要 ZIP 流式库或自定义实现

---

## 优先级矩阵

| #   | 候选项                         | 工作量   | 风险 | 影响     |
| --- | ------------------------------ | -------- | ---- | -------- |
| 4.1 | 修复 BarcodePrint XSS          | 30 分钟  | 低   | 安全     |
| 4.2 | 上传文件大小限制               | 15 分钟  | 低   | 安全     |
| 4.3 | 会话清理自动化                 | 15 分钟  | 低   | 运维     |
| 1.1 | 提取 formatDate/formatFileSize | 30 分钟  | 低   | 代码质量 |
| 1.3 | 提取 ZIP 构建器                | 1 小时   | 低   | 代码质量 |
| 5.1 | 移除已确认的死代码             | 15 分钟  | 低   | 代码质量 |
| 2.1 | 为领域定义行接口               | 2-3 小时 | 低   | 类型安全 |
| 7.1 | Google Fonts 优化              | 30 分钟  | 低   | 性能     |
| 3.1 | 拆分 order.ts                  | 2 小时   | 中等 | 可维护性 |
| 3.2 | 拆分 sample.ts                 | 1 小时   | 中等 | 可维护性 |
| 6.1 | 领域单元测试                   | 4-6 小时 | 低   | 质量     |
| 6.2 | Dashboard E2E 测试             | 4-6 小时 | 低   | 质量     |
| 7.3 | 流式 ZIP 下载                  | 2 小时   | 中等 | 性能     |
