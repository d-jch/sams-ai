# 翻译批次报告 — 运行手册、提示词与超级能力

**日期：** 2026-06-20 **批次：**
`docs/prompts/translate-batch-runbooks-prompts.md`

---

## 已翻译的文件

| 文件                                                                   | 状态                                           |
| ---------------------------------------------------------------------- | ---------------------------------------------- |
| `docs/runbooks/verification-playbook.md`                               | ✅ 已翻译（全文英文 → 中文）                   |
| `docs/superpowers/plans/2026-06-09-customer-registration.md`           | ✅ 已翻译（全文英文 → 中文）                   |
| `docs/superpowers/plans/2026-06-09-development-baseline.md`            | ✅ 已翻译（全文英文 → 中文）                   |
| `docs/superpowers/plans/2026-06-19-fresh-docs-modernization.md`        | ✅ 已翻译（标题和描述 → 中文，任务已标记完成） |
| `docs/superpowers/specs/2026-06-09-customer-registration-design.md`    | ✅ 已翻译（全文英文 → 中文）                   |
| `docs/superpowers/specs/2026-06-09-development-baseline-design.md`     | ✅ 已翻译（全文英文 → 中文）                   |
| `docs/superpowers/specs/2026-06-19-fresh-docs-modernization-design.md` | ✅ 已翻译（全文英文 → 中文）                   |

## 跳过的文件（已是中文）

| 文件                                               | 原因     |
| -------------------------------------------------- | -------- |
| `docs/prompts/claude-sams-worker-prompts.md`       | 已为中文 |
| `docs/prompts/claude-translate-docs-zh.md`         | 已为中文 |
| `docs/prompts/claude-translate-docs-zh-batches.md` | 已为中文 |
| `docs/prompts/translate-batch-audits-plans.md`     | 已为中文 |
| `docs/prompts/translate-batch-guides-api.md`       | 已为中文 |
| `docs/prompts/translate-batch-agent-assets.md`     | 已为中文 |
| `docs/prompts/translate-batch-runbooks-prompts.md` | 已为中文 |
| `docs/runbooks/nightly-ai-ops.md`                  | 已为中文 |

## 验证

| 命令                    | 结果    |
| ----------------------- | ------- |
| `deno fmt`（15 个文件） | ✅ 通过 |

## 备注

- 所有代码块、命令、路径、环境变量和标识符均保持不变。
- Markdown 结构、表格、链接和锚点已保留。
- 术语遵循翻译指南：route = 路由、handler = 处理器、middleware = 中间件、island
  = Island 组件、layout = 布局、session = 会话、permission = 权限、migration =
  迁移、endpoint = 端点、audit = 审计、remediation = 修复。
