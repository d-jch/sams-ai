# Lab Queue MVP 改动快速评估

## 改动概览

- 核心域逻辑：`lib/domain/order.ts` (+151行) 和 `lib/domain/types.ts` (+88行)
  实现队列管理
- UI 集成：`PortalSidebar.tsx` 和 `Sidebar.tsx` 添加导航入口
- 权限控制：`lib/auth/access.ts` 增加访问检查

## 主要风险

1. **域逻辑复杂度**：order.ts 大幅扩展，需确保状态机清晰
2. **类型安全**：新增类型定义需全面覆盖边界情况
3. **UI 集成**：侧边栏变更可能影响现有用户体验

## 建议

继续推进：改动集中在核心功能，类型定义完善，建议补充单元测试后合并。

## Codex 验证备注

- Claude 本次只基于 `git diff --stat`，未统计 untracked 新文件。
- 实际新增了 `016_lab_work_queues.sql`、`lib/domain/lab.ts`、`/lab`
  页面、`/api/v1/lab/queues` 和 service catalog 集成测试扩展。
- `deno task migrate:status` 已确认 016 迁移 applied。
- service catalog 集成测试已覆盖非 Sanger 服务需求提交后创建 `sample_receiving`
  lab task。
