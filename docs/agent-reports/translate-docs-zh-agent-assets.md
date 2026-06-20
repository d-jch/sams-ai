# 中文翻译批次报告 — Agent 资产

**日期**：2026-06-20 **批次**：Agent 资产（`.agents/skills/sams-ai/` +
`docs/agent-reports/`）

---

## 已翻译的文件

| #  | 文件                                                    | 状态    | 说明                   |
| -- | ------------------------------------------------------- | ------- | ---------------------- |
| 1  | `.agents/skills/sams-ai/SKILL.md`                       | ⏭️ 跳过 | 已是简体中文，无需翻译 |
| 2  | `.agents/skills/sams-ai/references/auth-flow.md`        | ⏭️ 跳过 | 已是简体中文，无需翻译 |
| 3  | `.agents/skills/sams-ai/references/data-dictionary.md`  | ⏭️ 跳过 | 已是简体中文，无需翻译 |
| 4  | `.agents/skills/sams-ai/references/domain-types.md`     | ⏭️ 跳过 | 已是简体中文，无需翻译 |
| 5  | `.agents/skills/sams-ai/references/route-map.md`        | ✅ 完成 | 全文翻译（约 300 行）  |
| 6  | `.agents/skills/sams-ai/references/testing-patterns.md` | ✅ 完成 | 全文翻译（约 600 行）  |
| 7  | `docs/agent-reports/api-contract-r2.md`                 | ✅ 完成 | 全文翻译               |
| 8  | `docs/agent-reports/code-r1.md`                         | ✅ 完成 | 全文翻译               |
| 9  | `docs/agent-reports/cross-audit-r1.md`                  | ✅ 完成 | 全文翻译               |
| 10 | `docs/agent-reports/implementation-session.md`          | ✅ 完成 | 全文翻译               |
| 11 | `docs/agent-reports/lib-audit.md`                       | ✅ 完成 | 全文翻译               |
| 12 | `docs/agent-reports/openapi-skeleton-r1.md`             | ✅ 完成 | 全文翻译               |
| 13 | `docs/agent-reports/routes-audit.md`                    | ✅ 完成 | 全文翻译               |
| 14 | `docs/agent-reports/ui-tests-audit.md`                  | ✅ 完成 | 全文翻译               |
| 15 | `docs/agent-reports/skill-r1.md`                        | ✅ 完成 | 全文翻译               |
| 16 | `docs/agent-reports/skill-r2.md`                        | ✅ 完成 | 全文翻译               |

**总计**：16 个文件，12 个已翻译，4 个跳过（已是中文）。

---

## 验证命令结果

| 命令                          | 结果                                                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `deno fmt` (批次文件)         | ✅ 10 个文件已格式化（`.agents` 目录被 `deno.json` 排除，符合预期）                                                        |
| `deno fmt --check` (批次文件) | ✅ 10 个文件格式检查通过                                                                                                   |
| `deno task check`             | ⚠️ 失败 — 但失败的文件均为批次外的预先存在问题（`docs/audits/`、`docs/agent-reports/translate-docs-zh-*.md` 中的表格格式） |

---

## 翻译保留项

以下内容在翻译中保持原样未动：

- 代码块（TypeScript、JSON、bash、SQL）
- 文件路径（如 `lib/auth/rbac.ts`、`routes/(dashboard)/samples/index.tsx`）
- 路由路径（如 `/api/v1/health`、`/portal/my-orders`）
- 命令（如 `deno fmt`、`deno task check`、`deno test -A`）
- 环境变量（如 `DATABASE_URL`、`CSRF_ORIGINS`）
- 标识符和函数名（如 `hasPermission`、`requirePermission`、`define.handlers`）
- 权限字符串（如 `sample:read`、`user:create`、`portal:read`）
- 状态枚举值（如 `draft`、`submitted`、`qc_pending`）
- 严重级别标签（如 `P0`、`P1`、`HIGH`、`MEDIUM`、`LOW`、`🔴`、`🟡`、`🟢`）

---

## 需要人工审查的说明

1. **`deno task check`
   预先存在的失败**：批次外的多个文件（`docs/audits/full-codebase-audit.md`、`docs/audits/security-audit.md`、`docs/audits/fresh-deno-framework-audit.md`、`docs/agent-reports/translate-docs-zh-pilot-safe.md`、`docs/agent-reports/translate-docs-zh-pilot.md`、`docs/agent-reports/translate-docs-zh-audits-plans.md`）存在
   `deno fmt` 格式不一致。这些是先前翻译批次的遗留问题，不在本批次范围内。

2. **`.agents` 目录排除**：`.agents/skills/sams-ai/references/route-map.md` 和
   `.agents/skills/sams-ai/references/testing-patterns.md` 被 `deno.json` 的
   `exclude` 数组排除在 `deno fmt`
   之外。这是有意的设计（技能文件是创作内容），无需额外处理。

3. **lib-audit.md 首行异常**：原文件以
   `Execution errorfor read-only — I'll output the report directly instead of writing a file.`
   开头，这是代理执行时的错误输出。翻译中保留了此行为原样，仅翻译了文本内容。
