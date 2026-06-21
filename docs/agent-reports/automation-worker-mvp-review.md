# Automation Worker MVP Review

**审查范围**: `lib/domain/automation.ts`, `routes/api/v1/automation/jobs/`,
`tests/integration/instrument-adapters.test.ts` **日期**: 2026-06-20

## 并发安全

- **claim**: 使用 `FOR UPDATE SKIP LOCKED` +
  单行子查询，防止重复领取，实现正确。
- **complete/fail**: `WHERE status='running' AND locked_by=$workerId`
  三重校验（状态+锁主+ID），防误操作。
- **幂等性**: `instrument_events` 按 `(adapter_id, adapter_event_id)`
  冲突忽略；`automation_jobs` 按 `idempotency_key` 冲突忽略，均正确。

## 权限边界问题

- 三个端点共用 `equipment:update` 权限，粒度过粗——任何能管理设备的用户均可伪装
  workerId 领取/完成任务。建议新增 `automation:worker` 专用权限。
- `workerId` 来自请求体且无白名单校验，攻击者可伪造高优先级 worker 抢占任务。

## 无人实验室演进缺口

1. **无锁超时回收**: worker 崩溃后 `locked_at` 永久残留，缺少 TTL 过期+reaper
   机制。
2. **无死信队列**: `max_attempts` 耗尽后仅置 `failed`，无告警或人工复核入口。
3. **无 worker 健康检查**: 缺少 worker 心跳或注册表，无法感知在线 worker 数量。
4. **无老化优先级提升**: 长时间排队的 normal 任务不会自动升级为 high/urgent。
5. **测试不足**: 缺少并发 claim 竞争测试、maxAttempts 耗尽终态测试、workerId
   伪造拒绝测试。
