# SAMS 项目审查报告

审查日期：2026-05-27\
范围：Deno Fresh 2 应用、PostgreSQL
迁移、认证授权、领域模型、API/页面路由、实验室业务设计\
结论：当前项目处于 LIMS
原型阶段，尚不适合商用测序实验室生产使用，更不适合长期无人实验室运行。需要先补齐安全边界、数据一致性、审计合规和测序实验室核心业务模型。

## Fresh 2 文档核实结论

已根据本地最新文档 `~/fresh/docs/latest/` 复核 Fresh 相关判断：

- 纯 API 路由使用 `export const handlers = define.handlers(...)` 是 Fresh 2
  文档写法。项目中 `routes/api/v1/**` 使用 `handlers` 与 Fresh 2 文档一致。
- `deno lint` 当前报出的 `fresh-handler-export` 与本地 Fresh 2
  文档冲突。该问题不应直接判定为 API 路由错误，更准确的结论是：lint
  规则或版本可能与 Fresh 2 的 `handlers` 约定不匹配，需要调整 lint 配置或确认
  Fresh/Deno lint 版本兼容性。
- 带页面组件并通过 `page()` 传数据的路由使用
  `export const handler = define.handlers(...)` 是 Fresh 2
  文档写法，项目中多数页面路由写法正确。
- `_middleware.ts` 默认导出 `define.middleware(...)` 是 Fresh 2 文档写法，项目中
  dashboard/portal/API middleware 的导出形式正确。
- Fresh 2 推荐使用 `HttpError` 和 `app.onError()` 处理 HTTP 错误。项目当前在
  `main.ts` 顶层 middleware 中 catch 所有异常并返回 500，会丢失业务错误状态码。
- Fresh 2 自带 `csrf()`
  middleware，项目目前未启用。对于登录、注册、客户资料修改、后台表单和
  API，这是上线前必须补齐的安全措施。

## 最高优先级问题

### 1. SQL 注入风险

`lib/domain/sample.ts` 中 `listSamples()` 接收 `filter.sort` 后直接拼接到 SQL：

```ts
const sortField = filter.sort ?? "created_at";
...
ORDER BY s.${sortField} ${sortOrder}
```

参数化只能保护 SQL 值，不能保护字段名。应改为白名单映射，例如只允许
`created_at`、`sample_code`、`status` 等明确字段。

### 2. 注册流程泄露明文密码

`routes/(auth)/register.tsx` 第一步收集密码后，把密码传到第二步页面数据并渲染为
hidden input。这样会把明文密码暴露到
HTML、浏览器历史、代理日志、错误快照或调试工具中。

建议改为：

- 单页一次性提交账号和客户资料；
- 或服务端创建短期注册草稿 token，不把密码回传浏览器；
- 或第一步先创建 pending user，第二步只补充 profile。

### 3. 后台页面缺少页面级 RBAC

`routes/(dashboard)/_middleware.ts`
只验证登录，没有验证用户是否具备访问后台页面的权限。API
路由虽然有权限检查，但后台页面直接调用 domain/query 读库，可能绕过 API RBAC。

建议：

- dashboard middleware 至少要求非客户角色或 `dashboard:read` 权限；
- 每个页面按资源要求 `sample:read`、`order:read`、`customer:read`；
- 页面操作入口和后端 action 都必须做权限判断。

### 4. 编号生成并发不安全

客户、订单、样本编号使用 `MAX()+1` 或随机数加一次重试：

- `createSample()` 生成 `SAM-YYYYMMDD-0001`
- `createOrder()` 生成 `ORD-YYYYMMDD-0001`
- 注册客户生成随机 `CYYYYxxxxxx`

并发请求下会撞唯一键或产生用户可见失败。商用系统应改为数据库 sequence、日期分区
sequence、独立编号表加行锁，或带唯一冲突重试的编号服务。

### 5. 错误处理错误地返回 500

项目定义了 `AppError`、`NotFoundError`、`ValidationError`、`ConflictError`，但
`main.ts` 只特殊处理 `Response`，其他异常统一返回 500。

影响：

- 404、400、409 会被返回成 500；
- API 客户端无法正确处理业务错误；
- 日志中会混淆真正系统故障和普通业务失败。

建议：

- 使用 Fresh 2 `HttpError`；
- 或在 `app.onError()` / 顶层错误处理中识别 `AppError` 并返回对应状态码和 JSON。

### 6. 默认管理员弱密码

`lib/db/seed.ts` 默认创建 `admin / admin123`。这不能进入任何商用环境。

建议：

- 移除固定默认密码；
- 首次启动通过环境变量设置一次性管理员密码；
- 或部署后强制首次登录修改密码；
- seed 脚本在生产环境默认禁止执行。

## 安全与合规风险

### 认证与会话

当前问题：

- 登录没有限速、验证码、账号锁定或告警；
- Cookie 缺少 `Secure`；
- session 固定 8 小时，无轮换、无撤销全部设备、无可疑登录检测；
- 密码策略只有最小长度；
- 没有 MFA；
- 没有 CSRF 防护。

建议：

- 启用 Fresh `csrf()`；
- 根据环境设置 `Secure; HttpOnly; SameSite=Strict`；
- 登录失败计数、IP/账号维度限速、短期锁定；
- 管理员和实验室人员启用 MFA；
- 增加 session 管理页面和全量撤销能力。

### 审计日志

当前已有 `audit_log` 表和 `logAudit()`，但覆盖不足：

- 只记录部分 create/update/delete/status；
- 未稳定记录 IP、User-Agent、requestId；
- 多数更新没有完整 old/new diff；
- QC、custody、登录、权限变更、报告交付等关键事件缺审计；
- 没有不可篡改或追加式审计策略。

商用 LIMS 至少应审计：

- 登录/登出/失败登录；
- 用户、角色、权限变更；
- 客户资料变更；
- 样本接收、转移、拆分、消耗、销毁、退回；
- QC 结果录入和修改；
- 订单状态、报价、报告版本和交付；
- 设备任务、自动化异常和人工接管。

## 数据库与数据一致性

### 数据库约束不足

多数字段使用 `VARCHAR` 存枚举，例如 sample status、order status、qc
status、priority、storage condition。应用层 TypeScript
类型无法保护数据库中的非法写入。

建议增加：

- PostgreSQL enum 或 CHECK constraint；
- 数值范围约束，例如体积、浓度、RIN、A260/280；
- 状态字段合法值约束；
- 样本与订单客户一致性约束；
- 库位容量和占用约束；
- `updated_at` 自动更新时间 trigger；
- 关键业务表软删除唯一索引策略。

### 事务边界不足

部分业务操作跨多张表但没有在同一事务中完成。例如状态变更、custody event、audit
log、storage location count 更新应作为一个原子操作。

建议：

- 状态变更和审计同事务提交；
- 样本库位移动时同时更新
  custody、samples.storage_location_id、storage_locations.current_count；
- QC 结果录入和样本 QC 状态更新同事务；
- 订单完成和样本/报告状态联动同事务。

## 测序实验室业务模型缺口

当前模型覆盖了客户、订单、样本、QC、流转事件的雏形，但不足以支撑真实商用测序实验室。

建议补齐以下核心域：

- 样本接收：收样单、外观检查、接收异常、拒收、补样、退样；
- 容器模型：tube、plate、well、rack、box、freezer、slot；
- 样本派生：DNA/RNA 提取物、library、pool、aliquot、parent-child lineage；
- 实验批次：extraction batch、QC batch、library prep batch、pooling batch；
- 测序运行：instrument、flowcell、lane、run、index、sample sheet、demultiplex；
- 分析流程：pipeline、version、reference、analysis job、result artifact；
- 报告交付：报告版本、复核、批准、下载、客户确认；
- 失败与重做：failed QC、rework、rerun、deviation、CAPA；
- 计费：报价、合同、服务目录、发票、付款、成本核算。

## 无人实验室能力缺口

长期无人实验室不是简单的 LIMS 页面，而是调度、设备、异常恢复和人工接管系统。

建议新增：

- 任务队列：实验步骤、优先级、依赖、幂等 key、重试策略；
- 设备模型：状态心跳、能力、维护窗口、校准记录；
- 设备集成：扫码枪、自动化工作站、测序仪、冰箱、UPS、环境传感器；
- 异常处理：卡住、缺耗材、温控异常、设备离线、run failure；
- 人工接管：暂停、恢复、跳过、重跑、强制完成；
- 告警升级：站内、短信、邮件、电话或企业微信；
- 运行看板：当前任务、设备状态、样本位置、异常队列；
- 灾备：断电恢复、数据库备份、对象存储校验、审计日志留存。

## 代码质量与验证

执行结果：

- `deno task check` 失败：`deno fmt --check` 发现 40 个文件未格式化；
- `deno lint .` 失败：46 个问题，其中 `fresh-handler-export` 与 Fresh 2
  文档冲突，应单独处理；其他包括未使用变量、大量 `any`；
- `deno check main.ts` 通过。

建议：

- 先运行 `deno fmt` 统一格式；
- 清理未使用 import/变量；
- 为数据库 row 定义明确类型，减少 `any`；
- 针对 Fresh 2 的 `handlers` lint 冲突，确认依赖版本或禁用/覆盖该条规则；
- 建立最小测试集：认证、权限、编号并发、状态转移、客户隔离、API 错误码。

## 建议整改路线

### 第一阶段：上线阻断项

1. 修复 `sort` SQL 注入。
2. 改注册流程，禁止回传明文密码。
3. 加 dashboard 页面级 RBAC。
4. 启用 CSRF、防登录暴力破解、Secure Cookie。
5. 移除默认管理员弱密码。
6. 修复错误处理，让业务错误返回正确状态码。
7. 统一格式化并让 `deno task check` 可用。

### 第二阶段：数据一致性

1. 编号生成改为数据库安全方案。
2. 增加 enum/check/foreign key/范围约束。
3. 状态变更、审计、custody、QC 更新纳入事务。
4. 补齐审计字段和审计覆盖。
5. 加客户数据隔离测试和权限测试。

### 第三阶段：真实 LIMS 能力

1. 补齐样本容器、批次、派生样本、库位模型。
2. 建立实验流程状态机和可配置 workflow。
3. 建立测序 run、flowcell、lane、sample sheet、分析任务模型。
4. 增加报告复核、批准、交付和版本管理。

### 第四阶段：无人实验室

1. 建任务队列和设备状态模型。
2. 接入设备心跳和自动化任务。
3. 建异常恢复、人工接管和告警升级。
4. 建运行看板、审计留存和灾备演练。

## 总体判断

项目方向是合理的：Fresh 2 + PostgreSQL
适合快速构建一个服务端渲染、数据库驱动的实验室管理系统。但当前实现还缺少商用
LIMS 的安全、合规、数据一致性和实验流程深度。

短期有人参与的内部原型可以继续迭代；如果要承接真实客户样本，必须先完成第一、第二阶段。长期无人实验室应在稳定
LIMS 内核之上，再建设任务调度、设备集成和异常恢复体系。
