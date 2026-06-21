# Service Catalog Design 执行报告

## 本轮目标

围绕“商业化测序实验室
LIMS，多代、多类型测序服务，最终演化成无人实验室”的长期目标，沉淀服务目录和多测序类型订单模型设计。

## 处理结果

- 新增 `docs/specs/commercial-service-catalog-design.md`。
- 设计覆盖一代、二代、三代和定制测序服务分类。
- 明确
  `service_categories`、`services`、`service_versions`、`service_requirements`、`service_form_schemas`、`service_result_schemas`、`service_pricing_rules`
  的字段。
- 明确现有 Sanger 下单模型的兼容路径：保留 `SangerReactionTable` 和
  `order_item_reactions`，给 `order_items` 前向补充服务版本字段。
- 给出 portal、员工端、API、迁移、测试和 MVP/V2/V3 路线。

## Claude 状态

已派发 `sams-claude-service-catalog` 任务。Claude
成功读取了路线图、订单迁移、domain types、Sanger 反应模型、API 文档、portal
下单页等上下文，但在“准备写文档”后长时间未落盘。为避免没有产物沉淀，已中断该会话并由
Codex 写入设计文档。

## 后续建议

下一批可继续派发：

1. `docs/specs/lab-operations-dashboard-design.md`
2. `docs/specs/instrument-integration-architecture.md`
3. `docs/specs/result-delivery-v2.md`
4. 服务目录 MVP 的数据库迁移实现计划
