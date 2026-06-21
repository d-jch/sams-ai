# Automation Worker Hardening Review

- 本轮已将 worker 任务 API 从 `equipment:update` 收紧为 `automation:worker`。
- 新增 `018_automation_worker_permissions.sql`，创建 `automation_worker`
  角色，并给 admin/lab_manager `automation:*`。
- `claimNextAutomationJob` 现在会先回收超时的 `running` 任务，避免 worker
  崩溃后任务永久卡死。
- 回收逻辑仅重排 `attempt_count < max_attempts`
  的任务，避免已耗尽任务反复进入队列。
- 并发领取仍使用 `FOR UPDATE SKIP LOCKED`，并新增测试证明两个 worker
  只能有一个拿到同一任务。
- 新增 maxAttempts 耗尽测试，确认失败达到上限后任务进入 `failed` 而不是继续
  requeue。
- 新增过期锁回收测试，确认 stale lock 可被释放并由新 worker 重新领取。
- 剩余风险：API 仍依赖登录 session，真实无人实验室 worker 还需要
  token/mTLS、worker 注册表和心跳。
- 剩余风险：`failed` 任务目前只有状态，没有死信队列、告警或人工复核页面。
- 验证：`deno task migrate`、12 个相关 integration tests、`deno task check`
  均已通过。
- Claude 复审尝试失败：本次 Claude 调用卡在 API retry，已中断，没有报告落盘。
