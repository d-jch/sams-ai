# Lab Operations Dashboard Design 执行报告

## 本轮目标

继续推动 SAMS 从订单/样品 CRUD 演进为商业化测序实验室
LIMS，重点沉淀员工端生产运营层、work queue、SLA、仪器 run 和异常队列设计。

## 处理结果

- 新增 `docs/specs/lab-operations-dashboard-design.md`。
- 覆盖样品接收、QC、制备、上机、分析、结果发布、异常七类队列。
- 定义
  `work_queues`、`lab_tasks`、`instrument_runs`、`equipment`、`reagents`、`exceptions`
  的核心字段。
- 明确 Fresh 页面、API、权限、SLA 指标、与服务目录和样品生命周期的关系。
- 给出 MVP/V2/V3 实施顺序和测试计划。

## Claude 状态

已派发 `sams-claude-lab-ops` 任务。Claude 成功读取路线图、lab operations prompt
和 service catalog
spec，但再次停在准备写文档阶段未落盘。为保证资产沉淀，已中断会话并由 Codex
写入设计文档。

## 下一步建议

1. 继续产出 `docs/specs/instrument-integration-architecture.md`。
2. 继续产出 `docs/specs/result-delivery-v2.md`。
3. 将 service catalog 和 lab operations 设计合并成实施计划。
4. 开始实现 MVP 迁移和只读服务目录页面。
