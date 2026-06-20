# SAMS 测试覆盖计划

**日期：** 2026-06-19 **范围：** SAMS 应用的全面测试覆盖策略

---

## 当前状态

### 测试清单

| 级别     | 文件数 | 测试数 | 覆盖领域                                                   |
| -------- | ------ | ------ | ---------------------------------------------------------- |
| 单元测试 | 4      | 10     | auth-access、fresh-security、app-wrapper、sanger-reactions |
| 集成测试 | 1      | 3      | portal-order-flow（草稿→提交→撤销→删除）                   |
| E2E 测试 | 4      | 14     | 登录、登出、注册、sanger-order                             |
| 页面对象 | 2      | —      | LoginPage、RegisterPage                                    |

### 已覆盖

- **认证流程：** 登录（5 个场景）、登出（2 个）、注册（5 个）
- **Portal Sanger 订单：** 完整生命周期（1 个综合测试）、双击去重（1 个）
- **认证访问路由：** 基于权限的首页路由（3 个测试）
- **安全配置：** CSRF 来源、CSP 指令（4 个测试）
- **应用外壳：** HTML 外壳渲染（1 个测试）
- **Sanger 反应：** 空行过滤（2 个测试）

### 未覆盖

- 所有领域函数（customer、order、sample、user、result）
- 认证中间件行为（会话验证、Cookie 处理）
- RBAC 权限检查（hasPermission、requirePermission）
- Dashboard CRUD 工作流（样本、订单、客户、用户）
- 文件上传/下载操作
- 条码扫描和样本接收
- 状态转换状态机
- 审计日志
- 错误处理路径
- 分页和筛选
- Portal 资料管理

---

## 覆盖缺口分析

### 关键缺口（生产风险）

| 缺口              | 风险                      | 受影响文件                                       |
| ----------------- | ------------------------- | ------------------------------------------------ |
| 领域函数测试      | 业务逻辑 bug 无法被检测到 | `lib/domain/*.ts`（5 个文件，2,439 行）          |
| 状态转换测试      | 可能发生无效状态变更      | `lib/domain/sample.ts`、`lib/domain/order.ts`    |
| 认证中间件测试    | 会话处理 bug 不可见       | `lib/auth/middleware.ts`、`lib/auth/session.ts`  |
| 文件上传/下载测试 | 可能发生数据丢失或损坏    | `lib/domain/result.ts`、`routes/api/v1/results/` |

### 高优先级缺口

| 缺口               | 风险                     | 受影响文件                           |
| ------------------ | ------------------------ | ------------------------------------ |
| Dashboard E2E 测试 | 员工工作流未经端到端测试 | `routes/(dashboard)/*`               |
| RBAC 测试          | 可能发生权限绕过         | `lib/auth/rbac.ts`                   |
| 条码扫描 E2E       | 实验室接收工作流未测试   | `islands/BarcodeScanner.tsx`         |
| 结果上传 E2E       | 文件处理 bug 不可见      | `islands/ResultUpload.tsx`、API 路由 |

### 中等优先级缺口

| 缺口          | 风险                 | 受影响文件                    |
| ------------- | -------------------- | ----------------------------- |
| 分页测试      | 偏移错误、空页面     | `lib/pagination.ts`、列表路由 |
| 搜索/筛选测试 | 查询参数 bug         | 领域列表函数                  |
| 错误处理测试  | 错误状态码、信息泄露 | `main.ts` 错误处理器          |
| 审计日志测试  | 审计条目缺失         | `lib/audit.ts`                |

---

## 测试计划

### 第一阶段：领域函数单元测试

**目标：** 在不依赖数据库的情况下测试所有领域函数。

**方法：** 使用 Deno 内置 mock 或轻量级 stub 模拟 DB
层（`query`、`queryOne`、`execute`）。

#### 1.1 Customer 领域测试

**文件：** `tests/unit/domain/customer.test.ts`

| 测试                             | 描述                               |
| -------------------------------- | ---------------------------------- |
| `createCustomer generates code`  | 验证通过序列生成 `CUST-XXXXX` 格式 |
| `createCustomer logs audit`      | 验证 `logAudit` 以正确参数被调用   |
| `updateCustomer partial update`  | 仅更新提供的字段                   |
| `deleteCustomer sets deleted_at` | 软删除，非硬删除                   |
| `listCustomers filters by type`  | 类型参数应用于查询                 |
| `listCustomers text search`      | `q` 参数搜索名称/编码/联系人       |

#### 1.2 Order 领域测试

**文件：** `tests/unit/domain/order.test.ts`

| 测试                                     | 描述                              |
| ---------------------------------------- | --------------------------------- |
| `createOrder generates code`             | 验证生成 `ORD-YYYYMMDD-XXXX` 格式 |
| `transitionOrderStatus valid`            | 允许按状态机的有效转换            |
| `transitionOrderStatus invalid`          | 拒绝无效转换并报错                |
| `VALID_ORDER_TRANSITIONS completeness`   | 所有 9 个状态都有定义的转换       |
| `createPortalSangerOrderWithSamples`     | 在事务中创建订单 + 项目 + 样本    |
| `submitPortalOrder validates required`   | 拒绝不完整的反应                  |
| `revokePortalOrder blocks after receipt` | 样本接收后不可撤销                |

#### 1.3 Sample 领域测试

**文件：** `tests/unit/domain/sample.test.ts`

| 测试                             | 描述                              |
| -------------------------------- | --------------------------------- |
| `createSample generates code`    | 验证生成 `SAM-YYYYMMDD-XXXX` 格式 |
| `transitionSampleStatus valid`   | 允许有效转换                      |
| `transitionSampleStatus invalid` | 拒绝无效转换                      |
| `VALID_TRANSITIONS completeness` | 所有 15 个状态都有定义的转换      |
| `findByBarcode returns sample`   | 条码查找正常工作                  |
| `findByBarcode returns null`     | 未知条码返回 null                 |
| `recordCustodyEvent inserts`     | 创建流转事件并记录审计            |

#### 1.4 User 领域测试

**文件：** `tests/unit/domain/user.test.ts`

| 测试                              | 描述                      |
| --------------------------------- | ------------------------- |
| `createUser validates uniqueness` | 拒绝重复的用户名/邮箱     |
| `createUser hashes password`      | 密码以 PBKDF2 哈希存储    |
| `toggleUserActive blocks self`    | 无法停用自己的账号        |
| `deleteUser blocks self`          | 无法删除自己的账号        |
| `deleteUser soft deletes`         | 设置 deleted_at，清理会话 |

#### 1.5 Result 领域测试

**文件：** `tests/unit/domain/result.test.ts`

| 测试                                   | 描述             |
| -------------------------------------- | ---------------- |
| `uploadResultFile validates kind`      | 拒绝未知文件类型 |
| `uploadResultFile verifies reaction`   | 反应必须属于订单 |
| `softDeleteResultFile sets deleted_at` | 软删除，非硬删除 |
| `getResultDownloadInfo returns path`   | 返回正确的存储键 |

---

### 第二阶段：认证和安全单元测试

#### 2.1 RBAC 测试

**文件：** `tests/unit/auth-rbac.test.ts`

| 测试                                  | 描述                              |
| ------------------------------------- | --------------------------------- |
| `hasPermission exact match`           | `sample:read` 匹配 `sample:read`  |
| `hasPermission wildcard *`            | `*` 匹配所有                      |
| `hasPermission resource wildcard`     | `sample:*` 匹配 `sample:read`     |
| `hasPermission no match`              | `order:read` 不匹配 `sample:read` |
| `requirePermission throws on missing` | 返回 403 Response                 |

#### 2.2 密码测试

**文件：** `tests/unit/auth-password.test.ts`

| 测试                                  | 描述                                   |
| ------------------------------------- | -------------------------------------- |
| `hashPassword produces PBKDF2 format` | 输出匹配 `pbkdf2:iterations:salt:hash` |
| `verifyPassword correct`              | 正确密码返回 true                      |
| `verifyPassword incorrect`            | 错误密码返回 false                     |
| `verifyPassword constant-time`        | 计时不泄露信息（可选）                 |

#### 2.3 速率限制测试

**文件：** `tests/unit/auth-ratelimit.test.ts`

| 测试                            | 描述                     |
| ------------------------------- | ------------------------ |
| `allows 10 attempts`            | 前 10 次调用返回允许     |
| `blocks 11th attempt`           | 第 11 次调用返回阻止     |
| `clear resets counter`          | 清除后，尝试次数重新允许 |
| `different IP+user independent` | 每个键独立计数           |

---

### 第三阶段：集成测试

#### 3.1 样本生命周期集成

**文件：** `tests/integration/sample-lifecycle.test.ts`

| 测试                            | 描述                                                                    |
| ------------------------------- | ----------------------------------------------------------------------- |
| `full lifecycle`                | registered → received → qc_pending → qc_passed → in_storage → completed |
| `invalid transition rejected`   | 不能从 registered 直接到 completed                                      |
| `custody chain recorded`        | 每次转换创建流转事件                                                    |
| `QC result recorded`            | QC 通过/失败创建 QC 结果条目                                            |
| `barcode lookup after creation` | findByBarcode 返回已创建的样本                                          |

#### 3.2 订单状态集成

**文件：** `tests/integration/order-status.test.ts`

| 测试                                                      | 描述               |
| --------------------------------------------------------- | ------------------ |
| `draft → submitted → confirmed → in_progress → completed` | 完整订单生命周期   |
| `submitted → returned → submitted`                        | 退回和重新提交流程 |
| `cannot return completed order`                           | 终态强制执行       |
| `order_date set on submit`                                | 自动填充字段       |

#### 3.3 用户管理集成

**文件：** `tests/integration/user-management.test.ts`

| 测试                        | 描述                   |
| --------------------------- | ---------------------- |
| `create user with role`     | 用户创建，角色已分配   |
| `change user role`          | 移除旧角色，添加新角色 |
| `soft delete and restore`   | 删除后可恢复用户       |
| `session cleanup on delete` | 删除用户时清理会话     |

---

### 第四阶段：Dashboard E2E 测试

#### 4.1 样本管理 E2E

**文件：** `tests/e2e/dashboard/sample-crud.spec.ts` **页面对象：**
`tests/pages/SampleListPage.ts`

| 测试                           | 描述                       |
| ------------------------------ | -------------------------- |
| `list samples with pagination` | 导航页面，验证数据         |
| `create new sample`            | 填写表单，提交，验证重定向 |
| `edit sample`                  | 修改字段，保存，验证变更   |
| `search samples`               | 按名称/编码筛选            |
| `filter by status`             | 状态下拉筛选列表           |

#### 4.2 订单管理 E2E

**文件：** `tests/e2e/dashboard/order-management.spec.ts` **页面对象：**
`tests/pages/OrderListPage.ts`

| 测试                     | 描述                              |
| ------------------------ | --------------------------------- |
| `list orders`            | 表格渲染正确列                    |
| `create new order`       | 选择客户，填写表单，提交          |
| `view order detail`      | 所有区域正确渲染                  |
| `return submitted order` | 订单恢复为草稿                    |
| `status filter`          | 按 draft/submitted/completed 筛选 |

#### 4.3 客户管理 E2E

**文件：** `tests/e2e/dashboard/customer-crud.spec.ts`

| 测试                   | 描述                       |
| ---------------------- | -------------------------- |
| `list customers`       | 表格渲染                   |
| `create customer`      | 填写表单，提交，验证重定向 |
| `view customer detail` | 信息和联系人显示           |

#### 4.4 条码接收 E2E

**文件：** `tests/e2e/dashboard/barcode-receiving.spec.ts`

| 测试                          | 描述                   |
| ----------------------------- | ---------------------- |
| `scan and receive sample`     | 输入条码，验证状态变更 |
| `unknown barcode shows error` | 处理不存在的条码       |
| `already received shows info` | 处理重复扫描           |

#### 4.5 结果上传 E2E

**文件：** `tests/e2e/dashboard/result-upload.spec.ts`

| 测试                         | 描述                     |
| ---------------------------- | ------------------------ |
| `upload AB1 file`            | 选择文件，上传，验证出现 |
| `download result file`       | 点击下载，验证文件内容   |
| `delete result file`         | 确认删除，验证已移除     |
| `invalid file type rejected` | 错误扩展名显示错误       |

---

### 第五阶段：Portal E2E 测试（补充）

#### 5.1 Portal 资料 E2E

**文件：** `tests/e2e/portal/profile.spec.ts`

| 测试                        | 描述                     |
| --------------------------- | ------------------------ |
| `view profile`              | 显示当前值               |
| `update profile`            | 修改名称/公司/电话，保存 |
| `required fields validated` | 空名称显示错误           |

#### 5.2 Portal 结果下载 E2E

**文件：** `tests/e2e/portal/result-download.spec.ts`

| 测试                              | 描述         |
| --------------------------------- | ------------ |
| `view results on completed order` | 结果区域可见 |
| `download single result`          | 文件下载     |
| `download all results`            | ZIP 下载     |

---

## 实施顺序

| 优先级 | 阶段                          | 测试数 | 工作量   | 依赖        |
| ------ | ----------------------------- | ------ | -------- | ----------- |
| 1      | 第二阶段（认证/安全）         | 10     | 2 小时   | 无          |
| 2      | 第一阶段 1.2（Order 领域）    | 7      | 2 小时   | DB 模拟设置 |
| 3      | 第一阶段 1.3（Sample 领域）   | 7      | 2 小时   | DB 模拟设置 |
| 4      | 第一阶段 1.1（Customer 领域） | 6      | 1 小时   | DB 模拟设置 |
| 5      | 第一阶段 1.4（User 领域）     | 5      | 1 小时   | DB 模拟设置 |
| 6      | 第一阶段 1.5（Result 领域）   | 4      | 1 小时   | 存储模拟    |
| 7      | 第三阶段（集成）              | 12     | 3 小时   | 活数据库    |
| 8      | 第四阶段 4.1（Sample E2E）    | 5      | 2 小时   | 页面对象    |
| 9      | 第四阶段 4.2（Order E2E）     | 5      | 2 小时   | 页面对象    |
| 10     | 第四阶段 4.3（Customer E2E）  | 3      | 1 小时   | 页面对象    |
| 11     | 第四阶段 4.4（条码 E2E）      | 3      | 1.5 小时 | 页面对象    |
| 12     | 第四阶段 4.5（Result E2E）    | 4      | 2 小时   | 页面对象    |
| 13     | 第五阶段（Portal E2E）        | 5      | 2 小时   | 无          |

**总估计工作量：** 约 22 小时 **总新增测试：** 约 76 个

---

## 测试基础设施需求

### 单元测试的 DB 模拟

创建 `tests/helpers/db-mock.ts`，用于 stub `query`、`queryOne` 和 `execute`：

```typescript
// tests/helpers/db-mock.ts
export function createDbMock() {
  const calls: Array<{ fn: string; args: unknown[] }> = [];
  return {
    calls,
    query: (...args: unknown[]) => {
      calls.push({ fn: "query", args });
      return Promise.resolve([]);
    },
    queryOne: (...args: unknown[]) => {
      calls.push({ fn: "queryOne", args });
      return Promise.resolve(null);
    },
    execute: (...args: unknown[]) => {
      calls.push({ fn: "execute", args });
      return Promise.resolve({ rowCount: 1 });
    },
  };
}
```

### 额外的页面对象

| 页面对象           | 文件                                | 用于测试           |
| ------------------ | ----------------------------------- | ------------------ |
| SampleListPage     | `tests/pages/SampleListPage.ts`     | Dashboard 样本 E2E |
| OrderListPage      | `tests/pages/OrderListPage.ts`      | Dashboard 订单 E2E |
| CustomerListPage   | `tests/pages/CustomerListPage.ts`   | Dashboard 客户 E2E |
| BarcodeReceivePage | `tests/pages/BarcodeReceivePage.ts` | 条码接收 E2E       |

### 测试数据工厂

创建 `tests/helpers/factories.ts` 用于生成测试数据：

```typescript
export function sampleFactory(overrides = {}) {
  return {
    sampleName: "TEST-001",
    sampleTypeId: "...",
    customerId: "...",
    ...overrides,
  };
}
```

---

## 覆盖目标

| 指标               | 当前 | 目标 | 阶段     |
| ------------------ | ---- | ---- | -------- |
| 领域函数覆盖       | 0%   | 80%  | 第一阶段 |
| 认证/安全覆盖      | 30%  | 90%  | 第二阶段 |
| 集成测试数量       | 3    | 15   | 第三阶段 |
| Dashboard E2E 流程 | 0    | 5    | 第四阶段 |
| Portal E2E 流程    | 1    | 3    | 第五阶段 |
| 总测试数量         | 27   | 100+ | 全部     |
