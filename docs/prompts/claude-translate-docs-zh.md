# Claude 任务：将 SAMS 文档翻译为中文

你在 `/home/djch/projects/sams-ai` 目录下工作。

目标：将之前 Claude/Codex
工作者阅读或生成的项目文档翻译为清晰的简体中文，同时保留所有技术准确性。

范围：

- `.agents/skills/sams-ai/SKILL.md`
- `.agents/skills/sams-ai/references/*.md`
- `docs/agent-reports/*.md`
- `docs/audits/*.md`
- `docs/api-reference.md`
- `docs/api/api-contract-notes.md`
- `docs/claude-continuation.md`
- `docs/developer-guide.md`
- `docs/e2e-matrix.md`
- `docs/optimization-recommendations.md`
- `docs/project-conventions.md`
- `docs/prompts/claude-sams-worker-prompts.md`
- `docs/refactor-candidates.md`
- `docs/runbooks/*.md`
- `docs/test-coverage-plan.md`
- `docs/superpowers/plans/*.md`
- `docs/superpowers/specs/*.md`

不要翻译：

- 文档范围之外的源代码文件。
- `docs/api/openapi-v1-skeleton.json` 中的 JSON 键或结构性 JSON。
- 文件路径、路由路径、端点路径、命令名称、环境变量名称、数据库表名、列名、函数名、类名、权限字符串、状态枚举值、包名、导入说明符和代码块。
- 已经正确的现有中文文本。

翻译规则：

1. 使用简体中文。
2. 保留 Markdown 结构、标题级别、表格、列表、链接、锚点和代码块。
3. 保留 YAML front matter 键。仅在安全时翻译人类可读的值。
4. 保持技术术语可读性。优先使用：
   - route = 路由
   - handler = 处理器
   - middleware = 中间件
   - island = Island 组件
   - layout = 布局
   - session = 会话
   - permission = 权限
   - RBAC = RBAC
   - migration = 迁移
   - endpoint = 端点
   - remediation = 修复
   - audit = 审计
5. 保留严重级别标签，如
   `P0`、`P1`、`HIGH`、`MEDIUM`、`LOW`，但翻译周围的说明文字。
6. 在英文标题有助于搜索的情况下，先用中文并在括号中保留英文术语，例如：`## 权限模型 (Permission Model)`。
7. 不要编造新的发现。仅翻译并为清晰度做轻微润色。
8. 保持文档对将维护此 Fresh 2 + Deno + PostgreSQL 项目的中文开发者有用。

流程：

1. 使用 `rg --files` 确认范围内的文件。
2. 分批翻译文件。
3. 编辑后运行：

```bash
deno fmt
deno task check
```

4. 将简洁的完成报告写入 `docs/agent-reports/translate-docs-zh-r1.md`，包含：
   - 已翻译的文件
   - 故意跳过的文件及原因
   - 验证命令和结果
   - 仍需人工审查的文档

约束：

- 不要修改应用程序源代码。
- 不要删除文件。
- 不要提交。
- 如果文件大部分已是中文，仅润色明显的英文残留。
- 如果文档包含面向英文 LLM
  使用的提示词，翻译说明文字但保留精确的命令/路径/代码片段。
