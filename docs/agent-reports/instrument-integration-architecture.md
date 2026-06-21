# Instrument Integration Architecture 执行报告

## 本轮目标

继续推进 SAMS
面向商业化测序实验室和无人实验室的长期目标，沉淀仪器接入、worklist、result
ingestion、adapter 安全和机器人任务架构。

## 处理结果

- 新增 `docs/specs/instrument-integration-architecture.md`。
- 覆盖 worklist
  export/import、`instrument_adapters`、`instrument_events`、`automation_jobs`、`robot_tasks`。
- 明确文件 watcher、result ingestion、HMAC/mTLS、幂等、重试和异常处理。
- 区分 Sanger、NGS、long-read 的接入差异。
- 给出 MVP/V2/V3/V4 实施顺序和测试计划。

## Claude 状态

已派发 `sams-claude-unmanned-lab` 任务。Claude
成功按限定范围读取四份文档并输出了综合思路，但再次停在准备写文件阶段未落盘。为保证资产沉淀，已中断会话并由
Codex 写入设计文档。

## 后续建议

1. 继续产出 `docs/specs/result-delivery-v2.md`。
2. 将三份 spec 合并为实施路线：service catalog -> lab tasks -> instrument
   integration。
3. 开始实现服务目录 MVP 迁移和只读 API。
