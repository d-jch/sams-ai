# Service Catalog MVP 快速评审

## 本轮改动

- 3 个文件变更，新增 239 行，删除 4 行
- `PortalSidebar.tsx`：新增服务目录导航入口
- `lib/domain/order.ts`：扩展订单领域模型，支持服务目录关联
- `lib/domain/types.ts`：新增服务目录相关类型定义

## 主要风险

- 类型与领域模型改动较大（223 行），但无配套测试覆盖
- 数据库迁移文件（014、015）已存在但未纳入 diff，需确认迁移是否已执行
- 新增 API 路由和 Portal 页面（untracked）尚未与领域层集成验证

## 建议

建议继续，但需优先补充集成测试并确认数据库迁移状态，再合并入主干。

## Codex 验证备注

- Claude 本次只基于 `git diff --stat`，未统计 untracked 新文件。
- 迁移 `014_service_catalog`、`015_service_catalog_details` 已在本地数据库应用。
- 已补充 `tests/integration/service-catalog.test.ts`，覆盖服务目录 seed、Sanger
  服务版本锁定、非 Sanger 服务需求订单创建。
- `deno task check`、service catalog 集成测试、portal Sanger 回归测试均已通过。
