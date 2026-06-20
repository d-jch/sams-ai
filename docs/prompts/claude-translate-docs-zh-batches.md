# Claude 任务模板：将 SAMS 文档的一个批次翻译为中文

你在 `/home/djch/projects/sams-ai` 目录下工作。

目标：仅将 `FILES` 中列出的文件翻译为清晰的简体中文。

全局规则：

- 不要修改 `FILES` 以外的文件。
- 不要修改应用程序源代码。
- 不要删除文件。
- 不要提交。
- 保留 Markdown 结构、表格、链接、锚点和代码块。
- 保留文件路径、路由路径、端点路径、命令、环境变量、数据库名称、表名、列名、函数名、类名、权限字符串、状态枚举值、包名、导入说明符和代码块。
- 如果某个文件包含 JSON 类示例，请保留 JSON 键和 JSON 结构。
- 已经正确的现有中文文本应保持不变或仅做轻微润色。
- 翻译为简体中文，面向维护此 Fresh 2 + Deno + PostgreSQL 项目的开发者。
- 保持术语可读性：
  - route = 路由
  - handler = 处理器
  - middleware = 中间件
  - island = Island 组件
  - layout = 布局
  - session = 会话
  - permission = 权限
  - migration = 迁移
  - endpoint = 端点
  - audit = 审计
  - remediation = 修复
- 保留严重级别标签，如
  `P0`、`P1`、`HIGH`、`MEDIUM`、`LOW`，并翻译周围的说明文字。
- 在英文标题有助于搜索的情况下，先用中文并在括号中保留英文术语。

必需流程：

1. 读取 `FILES` 中的每个文件。
2. 就地翻译每个文件。
3. 编辑后运行 `deno fmt`。
4. 运行 `deno task check`。
5. 将 `REPORT` 中列出的完成报告写入指定文件，包含：
   - 已翻译的文件
   - 跳过的文件及原因
   - 验证命令结果
   - 剩余需要人工审查的说明

批次特定值由调用方提供。
