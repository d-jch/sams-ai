# SAMS E2E 测试覆盖矩阵

## 当前覆盖

| 流程               | 测试文件                                | 状态 | 场景                                                                                                 |
| ------------------ | --------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------- |
| 登录               | `tests/e2e/auth/login.spec.ts`          | ✅   | 表单可见性、错误凭据、空字段、成功重定向、速率限制                                                   |
| 登出               | `tests/e2e/auth/logout.spec.ts`         | ✅   | 会话清除、重定向到登录、受保护路由阻止                                                               |
| 注册               | `tests/e2e/auth/register.spec.ts`       | ✅   | 表单字段、密码不匹配、重复邮箱、字段保留、成功                                                       |
| Portal Sanger 订单 | `tests/e2e/portal/sanger-order.spec.ts` | ✅   | 完整生命周期：注册→登录→创建草稿→上传模板→提交→撤销→删除、双击保护、admin 路由访问检查、样本名称验证 |

## 缺失覆盖

### 高优先级

| 流程                | 优先级 | 原因                        |
| ------------------- | ------ | --------------------------- |
| Dashboard 样本 CRUD | 🔴 高  | 核心员工工作流，无 E2E 覆盖 |
| Dashboard 订单管理  | 🔴 高  | 状态转换、退回草稿          |
| Dashboard 客户 CRUD | 🔴 高  | 核心实体管理                |
| 文件上传（结果）    | 🔴 高  | 关键数据路径，无 E2E 覆盖   |
| 文件下载（Portal）  | 🔴 高  | 面向客户的结果交付          |
| 条码扫描/接收       | 🔴 高  | 关键实验室工作流            |

### 中等优先级

| 流程                   | 优先级 | 原因               |
| ---------------------- | ------ | ------------------ |
| 用户管理（admin）      | 🟡 中  | 仅管理员，频率较低 |
| 资料更新（Portal）     | 🟡 中  | 简单表单，低风险   |
| 订单详情查看（Portal） | 🟡 中  | 只读，低风险       |
| 样本编辑               | 🟡 中  | 数据录入，中等风险 |
| 流转链查看             | 🟡 中  | 只读时间线         |
| 分页                   | 🟡 中  | 导航正确性         |
| 搜索/筛选              | 🟡 中  | 查询参数处理       |

### 低优先级

| 流程     | 优先级 | 原因               |
| -------- | ------ | ------------------ |
| 主题切换 | 🟢 低  | 外观，无数据影响   |
| 设备页面 | 🟢 低  | 占位页面（无功能） |
| 试剂页面 | 🟢 低  | 占位页面（无功能） |
| 报告页面 | 🟢 低  | 占位页面（无功能） |

## 按类别测试缺口

### 认证与授权

- [x] 登录流程（`tests/e2e/auth/login.spec.ts`）
- [x] 登出流程（`tests/e2e/auth/logout.spec.ts`）
- [x] 注册流程（`tests/e2e/auth/register.spec.ts`）
- [ ] 会话过期（8 小时 TTL）
- [ ] CSRF 保护验证
- [ ] 错误角色的权限拒绝
- [ ] Portal 用户被阻止访问 Dashboard
- [ ] 并发会话处理

### 数据操作

- [ ] 创建/编辑/删除样本
- [ ] 样本状态转换（`lib/domain/sample.ts:VALID_TRANSITIONS`）
- [ ] 创建/编辑/删除订单
- [ ] 订单状态转换（`lib/domain/order.ts:VALID_ORDER_TRANSITIONS`）
- [ ] 创建/编辑/删除客户
- [ ] 用户 CRUD（admin）（`routes/(dashboard)/admin/users/`）
- [ ] 批量条码接收（`islands/BarcodeScanner.tsx`）

### 文件操作

- [ ] 上传 AB1/SEQ
      文件（`islands/ResultUpload.tsx`、`routes/api/v1/orders/[orderId]/results/upload.ts`）
- [ ] 下载单个结果（`routes/api/v1/results/[resultId]/download.ts`）
- [ ] 下载所有结果（ZIP）（`routes/api/v1/portal/orders/[orderId]/results/download-all.ts`）
- [ ] 删除结果文件（`routes/api/v1/results/[resultId].ts`）
- [ ] 文件类型验证（`lib/domain/result.ts:ALLOWED_FILE_KINDS`）
- [ ] 大文件处理

### Portal 工作流

- [x] Sanger 订单完整生命周期（`tests/e2e/portal/sanger-order.spec.ts`）
- [ ] 草稿自动保存
- [ ] 模板上传验证（`routes/portal/my-orders/sanger-template.xlsx.ts`）
- [ ] 提交不完整数据（`lib/domain/order.ts:validatePortalSangerReactions`）
- [ ] 查看已完成订单结果（`routes/portal/my-orders/[id].tsx`）
- [ ] 资料更新（`routes/portal/profile.tsx`）

### 单元测试覆盖缺口

- [ ] 领域函数：`lib/domain/customer.ts`（0 个测试）
- [ ] 领域函数：`lib/domain/order.ts`（0 个测试）
- [ ] 领域函数：`lib/domain/sample.ts`（0 个测试）
- [ ] 领域函数：`lib/domain/user.ts`（0 个测试）
- [ ] 领域函数：`lib/domain/result.ts`（0 个测试）
- [ ] 认证：`lib/auth/password.ts`（0 个测试）
- [ ] 认证：`lib/auth/session.ts`（0 个测试）
- [ ] 认证：`lib/auth/rbac.ts`（0 个测试）
- [x] 认证访问路由：`lib/auth/access.ts`（`tests/unit/auth-access.test.ts` 中 3
      个测试）
- [x] 安全配置：`lib/http/security.ts`（`tests/unit/fresh-security.test.ts` 中 4
      个测试）
- [x] Sanger
      反应：`lib/sanger_reactions.ts`（`tests/unit/sanger-reactions.test.ts` 中
      2 个测试）

## 推荐的 E2E 测试新增

### 第一阶段：核心工作流

1. **样本生命周期** — 创建 → 接收 → QC 通过 → 存储 → 完成
2. **订单管理** — 创建 → 确认 → 进行中 → 完成
3. **结果上传/下载** — 上传 AB1 → 在 Portal 中验证 → 下载
4. **条码接收** — 扫描条码 → 标记已接收 → 验证状态

### 第二阶段：边界场景

5. **权限边界** — 验证每个角色只能看到允许的页面
6. **并发编辑** — 两个用户编辑同一订单
7. **会话过期** — 工作流中途会话超时
8. **错误恢复** — 上传期间网络故障

### 第三阶段：性能

9. **大数据集分页** — 100+ 样本/订单
10. **批量操作** — 通过条码接收 50+ 样本
11. **文件大小限制** — 限制处的上传行为
