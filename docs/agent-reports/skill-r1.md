# 技能第一轮 — SAMS 代理技能

**日期**：2026-06-19 **范围**：为 SAMS 工作创建可复用的项目本地代理技能

---

## 创建的文件

| 文件                                                | 行数 | 用途                                                                           |
| --------------------------------------------------- | ---- | ------------------------------------------------------------------------------ |
| `.agents/skills/sams-ai/SKILL.md`                   | 288  | 主技能文件 — 架构图、Fresh 2 规则、数据库规则、认证/RBAC、验证工作流、常见陷阱 |
| `.agents/skills/sams-ai/references/domain-types.md` | 116  | 领域类型详情：Sample/Order/Customer 接口、状态枚举、过滤器类型、分页           |
| `.agents/skills/sams-ai/references/auth-flow.md`    | 107  | 认证流程：中间件链、会话生命周期、RBAC、Portal 所有权、错误处理、CSRF          |

**总计**：3 个文件共 511 行。

---

## 设计选择

### 技能结构

- **SKILL.md 低于 500 行**（实际 288
  行）：简洁到足以在上下文中加载而不会臃肿。参考文件保存更深层细节，按需阅读。
- **参考是补充性的，非必需**：主技能覆盖所有关键规则；参考为复杂任务提供类型签名和流程图。

### 包含内容

按代理错误频率优先排序：

1. **导入路径规则**（`define` 从 `../../utils.ts` 导入）— 此代码库中最常见的
   Fresh 2 错误。
2. **标签模板 SQL** — 安全关键，容易出错。
3. **权限检查** — 缺少 `requirePermission` 是静默 bug。
4. **Portal 所有权** — 忘记 `customerId` 检查是安全漏洞。
5. **POST → 303 重定向** — Fresh 2 约定，容易忘记。
6. **`deno fmt` 先于 `deno task check`** — 顺序很重要。

### 排除内容

- 完整领域函数签名（变化太频繁，存在于源代码中）
- 迁移 SQL 示例（阅读实际文件）
- E2E 测试模式（由现有 `e2e-testing` 技能覆盖）
- DaisyUI 类参考（使用文档）

### 命名

`.agents/skills/sams-ai/`
遵循现有技能目录约定（`.agents/skills/<name>/`）。`sams-ai` 名称匹配仓库名。

---

## 验证

```bash
# SKILL.md 行数
$ wc -l .agents/skills/sams-ai/SKILL.md
288 .agents/skills/sams-ai/SKILL.md

# deno fmt — .agents 在 deno.json 中被排除（有意的）
# Markdown 文件是纯文本，无需格式化

# deno task check — 未运行（会检查源文件，非技能文件）
# 技能文件是纯 Markdown，无 TypeScript
```

`.agents` 目录在 `deno.json` 的 `exclude` 数组中列出，因此 `deno fmt`
跳过它。这是正确的 — 技能文件是创作内容，非源代码。

---

## 技能覆盖内容

| 部分         | 关键点                                                                                                |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| 架构图       | 目录树、路由组、层级职责                                                                              |
| Fresh 2 规则 | `define.handlers`、`define.page`、`define.middleware`、`define.layout` 模式；POST→303；`f-client-nav` |
| 数据库规则   | 标签模板强制；映射函数；软删除过滤；迁移约定                                                          |
| 认证/RBAC    | `resource:action` 格式；`requirePermission` 用法；Portal 所有权检查；错误类层级                       |
| 样品生命周期 | 带分支的完整状态流；保管事件                                                                          |
| 验证工作流   | `deno fmt` → `deno task check` → `deno test` → 可选 E2E                                               |
| 常见陷阱     | 10 行常见错误及修复表                                                                                 |

---

## 后续可复用资产任务

**优先级**：一个 `testing-patterns.md` 参考，涵盖：

- 单元测试结构（Deno.test、assertEquals）
- 带真实数据库的集成测试设置/清理
- E2E 页面对象模式（现有 `tests/pages/`）
- 领域函数的 mock/stub 约定
- 如何编写迁移测试

这将通过覆盖工作流的"验证"部分来补充技能。
