# Instrument Adapter MVP 快速审查

- 本轮新增 `017_instrument_adapters.sql`，建立
  `instrument_adapters`、`instrument_events`、`automation_jobs` 三张表。
- 已种子化 `sanger_file_watcher` 和 `ngs_run_push` 两类适配器，覆盖 Sanger
  文件监听和 NGS run 状态推送入口。
- 新增
  `lib/domain/automation.ts`，支持适配器列表、心跳、设备事件幂等写入，并为结果/文件/run
  完成事件生成自动化任务。
- 新增内部 API：`POST /api/v1/instrument-adapters/:adapterCode/heartbeat` 和
  `POST /api/v1/instrument-adapters/:adapterCode/events`。
- `/equipment` 页面已从占位页升级为设备适配器和最近事件看板。
- 已新增集成测试覆盖心跳更新、事件幂等、自动化任务创建。
- 主要风险：当前 API 仍依赖内部登录态与 `equipment:update`，尚未实现真实设备
  token、签名校验、IP allowlist 或 mTLS。
- 主要缺口：`automation_jobs` 目前只入队，尚未实现
  worker、重试执行、死信队列和结果文件落库流程。
- 建议继续：下一步应做设备凭证/签名校验、automation
  worker、结果文件自动入库和设备异常告警。
- Codex 验证：`deno task migrate`、`deno task check`、相关 8 个 integration
  tests 均已通过。
