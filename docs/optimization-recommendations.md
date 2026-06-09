# 客户 Portal Sanger 下单优化建议

依据：2026-06-01 对 Sangon `newPrimerCx` 的 Playwright 调研，以及当前代码中的
Sanger 下单实现。

## 当前实现概览

当前 Sanger 下单入口主要在这些文件：

- `routes/portal/my-orders/new.tsx`：提交订单页，固定服务分类为“一代测序”，测序类型为
  `Sanger 测序`。
- `islands/SangerReactionTable.tsx`：前端反应表格，支持手动录入和 `.xlsx`
  上传解析。
- `lib/domain/order.ts`：创建 Sanger 订单、样本和
  `order_items.sequencing_config.reactions`。
- `routes/portal/my-orders/[id].tsx`：订单详情展示 Sanger 反应。
- `tests/e2e/portal/sanger-order.spec.ts`：覆盖客户注册、登录、提交 Sanger
  订单、查看详情。

现状已经解决了“一个样品可能有多个反应”的基础模型，但批量录入效率和模板闭环还不够。

## High Priority

### 1. 完成批量上传闭环：按钮文案、模板下载、模板字段校验

文件：

- `islands/SangerReactionTable.tsx`
- 可新增 `static/templates/sanger-order-template.xlsx` 或
  `static/templates/sanger-order-template.csv`
- `tests/e2e/portal/sanger-order.spec.ts`

建议：

- 将 `Excel批量上传` 改为 `批量上传`。
- 在同一工具栏增加 `下载模板` 按钮。
- 模板字段与页面字段保持一致，建议第一版字段为：样品名称、样品类型、抗性、载体名称、片段长度、样品备注、测序要求、引物类型、引物名称、引物序列。
- 上传后校验表头，不匹配时给出明确错误，例如“模板缺少：引物名称”。
- 保持 `.xlsx` 解析，但可额外支持 `.csv`，方便客户批量维护。

原因：

客户已经明确需要 Excel
批量上传。只有上传没有模板下载，会导致格式沟通成本和失败率很高。

测试：

- E2E 覆盖模板按钮可见、批量上传按钮文案、上传合法模板后生成多条反应。
- 单元测试或组件级测试覆盖表头缺失、空文件、非法文件类型。

### 2. 增加批量编辑辅助：复制填充、序列填充、删除空行、清空表格

文件：

- `islands/SangerReactionTable.tsx`
- `assets/styles.css`
- `tests/e2e/portal/sanger-order.spec.ts`

建议：

- 在表头或工具栏提供列级操作：
  - 样品名称：按前缀序列填充，例如 `SAMPLE-001` 到 `SAMPLE-010`。
  - 常用列：向下复制第一行值，例如样品类型、抗性、载体、测序要求、引物类型。
  - 全表：删除空行、清空表格。
- 第一阶段不必实现完整电子表格网格，先做明确的按钮和小菜单即可。
- 对“同一样品多个引物”的场景，增加“复制当前样品为新反应”操作，复制样品字段但清空引物字段。

原因：

Sanger 的实际录入高度重复。Sangon
的核心效率来自“同上/复制填充/序列填充”，这比单纯增加行更有价值。

测试：

- E2E 验证序列填充后提交订单，详情页能看到多条反应。
- E2E 验证删除空行不会提交空 reaction。

### 3. 单元格级校验和错误定位

文件：

- `islands/SangerReactionTable.tsx`
- `routes/portal/my-orders/new.tsx`
- `lib/domain/order.ts`
- `tests/e2e/portal/sanger-order.spec.ts`

建议：

- 前端在表格内标红缺失的必填字段：样品名称、样品类型、测序要求、引物类型、引物名称。
- 后端继续做最终校验，不信任前端。
- 错误消息包含行号和字段，例如“第 3 行缺少引物名称”。
- 提交失败后保留用户已填数据。

原因：

批量录入错误必须落到具体行列，否则客户难以修复。

测试：

- E2E 覆盖空引物名称提交失败，并显示行号。
- 集成测试覆盖后端拒绝无效 reaction。

## Medium Priority

### 4. 调整 Sanger 字段词汇，贴近客户认知

文件：

- `islands/SangerReactionTable.tsx`
- `lib/domain/order.ts`
- `routes/portal/my-orders/[id].tsx`

建议：

- 样品类型改为 Sangon
  风格或客户实验室常用词：`PCR产物(已纯化)`、`PCR产物(未纯化)`、`菌株`、`质粒`、`其他`。
- 测序要求补充 `多向`。
- 引物类型用 `通用`、`自带`、`合成`、`暂存引物`。
- 片段长度第一阶段可继续单字段；后续如果报价或实验条件需要，再拆为最小长度、最大长度。

原因：

当前 `菌样`、`PCR未纯化` 等词能用，但不如行业页面里的表达清晰。

### 5. 草稿保存和自动保存

文件：

- 新增或扩展草稿表/API，例如 `routes/portal/my-orders/drafts/*`
- `islands/SangerReactionTable.tsx`
- `lib/domain/order.ts`

建议：

- 第一阶段提供 `保存草稿` 手动按钮。
- 第二阶段增加本地自动保存到 `localStorage`，显示最近保存时间。
- 第三阶段再做服务端草稿，支持跨设备恢复。

原因：

批量录入耗时长，客户中途离开页面的概率高。自动保存对这种业务很关键。

### 6. 服务选择 IA：侧边栏保留大类，订单页选择具体类型

文件：

- `routes/portal/_layout.tsx`
- `routes/portal/my-orders/new.tsx`
- 后续可新增 `routes/portal/my-orders/new/sanger.tsx` 或在同页用服务类型分支渲染

建议：

- 侧边栏保持 `提交订单`，避免把“一代/二代/三代”做成过深导航。
- 订单页顶部先选择服务大类：一代、二代、三代。
- 选择一代后再选择具体类型：Sanger、质粒测序、PCR 产物测序等。
- 当前阶段默认进入一代 Sanger，但结构上为 NGS/三代预留。

原因：

客户通常在下单过程中最终确认测序类型。导航只负责进入“提交订单”，业务页负责逐步收窄服务。

## Low Priority

### 7. 右键菜单和 Excel 式快捷键

文件：

- `islands/SangerReactionTable.tsx`
- `assets/styles.css`

建议：

- 暂不引入完整电子表格库。
- 先支持 `Ctrl+V` 多行粘贴 TSV/CSV 到当前表格。
- 后续再考虑右键菜单，仅暴露复制、粘贴、清除、删除行、序列填充。

原因：

完整网格库的复杂度较高，会影响可访问性和维护成本。我们的第一阶段应把最高频动作做稳。

### 8. 暂存样品/暂存引物选择

文件：

- `routes/portal/my-samples/*`
- `routes/portal/my-orders/new.tsx`
- `islands/SangerReactionTable.tsx`

建议：

- 在样品名称和引物名称字段旁增加选择按钮，打开已有样品/引物选择弹窗。
- 选择后回填样品类型、抗性、载体、引物序列等字段。

原因：

这是成熟客户高频场景，但依赖样品库和引物库数据质量，可以排在批量上传之后。

## 推荐实施顺序

1. 批量上传文案和下载模板。
2. 模板表头校验和上传错误提示。
3. 删除空行、清空表格、复制当前样品为新反应。
4. 样品名称序列填充、列复制填充。
5. 单元格级校验和后端行号错误。
6. 草稿保存。
7. 多行粘贴和右键菜单。

## E2E 覆盖建议

继续沿用 `tests/e2e/portal/sanger-order.spec.ts`，按用户关键流拆测试：

- 手动创建单条 Sanger 反应并查看详情。
- 上传模板创建多条反应并查看详情。
- 使用复制样品/序列填充后提交。
- 缺少必填字段时显示行级错误且不创建订单。
- 删除空行后只提交有效反应。

这些测试优先覆盖客户下单主链路，不需要为右键菜单等增强交互过早写复杂 E2E。
