# Claude SAMS 工作者提示词

**项目：** SAMS（样品与订单管理系统） **技术栈：** Fresh 2.x + Deno + PostgreSQL
18.4 **最后更新：** 2026-06-19

将这些提示词复制粘贴到 Claude
会话中。每个提示词包含范围边界、允许的文件、禁止的操作、必需的验证和预期的报告格式。

---

## 1. 文档审计

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：审计所有文档的准确性、完整性以及与当前代码库的一致性。

范围：
- 读取项目根目录和 docs/ 目录中的每个 .md 文件
- 将文档声明与实际源代码进行交叉引用
- 检查文件路径、命令示例和架构描述是否为最新
- 识别过时信息、缺失部分和矛盾之处

允许的文件：
- 所有 .md 文件（只读）
- deno.json（用于验证命令名称）
- 源文件（只读，用于交叉引用）

禁止的操作：
- 不要编辑任何源代码、测试、迁移或配置文件
- 不要运行 git 命令
- 不要删除任何文件

验证：
- 每次文档更新后：deno fmt --check <file>
- 最终：deno task check

报告格式：
# 文档审计报告 — [日期]

## 已审阅文件
| 文件 | 状态 | 发现的问题 |
|------|--------|-------------|
| docs/developer-guide.md | ⚠️ | 过时的环境变量列表 |

## 发现的问题
1. [严重级别] [文件]：描述
   - 当前：文档中的说法
   - 实际：代码中的情况
   - 修复：建议的更改

## 摘要
- 审阅的文件总数：X
- 发现的问题数：X（严重/高/中/低）
- 建议的修复数：X
```

---

## 2. 路由审计

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：审计所有路由处理器的 Fresh 2 正确性、安全性和一致性。

范围：
- 读取 routes/ 中的每个文件（auth、dashboard、portal、api/v1 共 35 个文件）
- 检查 Fresh 2 模式：define.handlers()、define.page()、define.middleware()
- 验证 POST 处理器返回 303 重定向
- 检查 dashboard/API 处理器上的 requirePermission 调用
- 检查 portal 的所有权验证
- 识别重复代码、死代码和安全漏洞

允许的文件：
- routes/ 中的所有文件（只读）
- lib/auth/（只读，用于交叉引用）
- lib/errors.ts（只读）

禁止的操作：
- 不要编辑任何文件
- 不要运行 git 命令
- 不要删除任何文件

验证：
- 只读审计；无需验证代码更改

报告格式：
# 路由审计报告 — [日期]

## 路由映射
| 方法 | 路径 | 文件 | 认证 | 权限 |
|--------|------|------|------|------|

## 发现
### 安全问题
1. [严重级别] [文件:行号]：描述

### Fresh 2 模式违规
1. [文件:行号]：描述

### 代码重复
1. [文件]：描述

### 缺失的测试
1. [路由]：需要测试的内容

## 摘要
- 审阅的路由数：X
- 安全问题数：X
- 模式违规数：X
- 重复实例数：X
```

---

## 3. Lib/Domain 审计

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：审计所有 lib/ 代码的正确性、安全性和代码质量。

范围：
- 读取 lib/ 中的每个文件（auth、db、domain、http、storage 共 28 个文件）
- 检查 SQL 注入安全性（标记模板用法）
- 检查 N+1 查询模式
- 验证软删除过滤
- 检查错误处理和错误类使用
- 识别代码重复和重构机会

允许的文件：
- lib/ 中的所有文件（只读）
- lib/db/migrations/（只读）

禁止的操作：
- 不要编辑任何文件
- 不要运行 git 命令
- 不要删除任何文件

验证：
- 只读审计；无需验证代码更改

报告格式：
# Lib/Domain 审计报告 — [日期]

## 模块映射
| 模块 | 文件 | 行数 | 用途 |

## 发现
### SQL 安全性
1. [文件:行号]：发现

### N+1 查询
1. [文件:行号]：发现

### 代码重复
1. [文件]：描述

### 缺失的测试
1. [模块]：需要测试的内容

## 前 10 个重构候选
| # | 文件 | 问题 | 工作量 |
```

---

## 4. 认证/安全审计

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：对认证、授权和安全态势进行深度审计。

范围：
- 读取 lib/auth/（session.ts、rbac.ts、middleware.ts、password.ts、ratelimit.ts、
  access.ts）
- 读取 lib/http/security.ts（CSRF、CSP）
- 读取所有中间件文件（routes/*/_middleware.ts）
- 检查会话生命周期（创建、验证、过期、cookie 标志）
- 检查 RBAC 执行（路由中的权限检查）
- 检查 CSRF/CSP 配置
- 检查速率限制有效性
- 检查密码哈希强度

允许的文件：
- lib/auth/*（只读）
- lib/http/*（只读）
- routes/*/_middleware.ts（只读）
- main.ts（只读）

禁止的操作：
- 不要编辑任何文件
- 不要运行 git 命令
- 不要删除任何文件
- 不要使用真实凭据进行测试

验证：
- 只读审计；无需验证代码更改

报告格式：
# 认证/安全审计报告 — [日期]

## 会话管理
| 方面 | 状态 | 备注 |
|--------|--------|-------|
| Cookie 标志 | ✅/⚠️/🔴 | ... |
| TTL 执行 | ✅/⚠️/🔴 | ... |

## RBAC 执行
| 路由组 | 状态 | 备注 |
|-------------|--------|-------|
| Dashboard | ✅/⚠️/🔴 | ... |
| Portal | ✅/⚠️/🔴 | ... |
| API | ✅/⚠️/🔴 | ... |

## 安全发现
1. [严重级别] [文件:行号]：描述
   - 风险：可能出现的问题
   - 修复：建议的缓解措施

## 摘要
- 严重问题：X
- 高级问题：X
- 中级问题：X
- 低级问题：X
```

---

## 5. 测试加固

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：为未测试的 lib/ 模块添加单元测试。重点关注领域函数、认证模块和错误处理。

范围：
- 创建 tests/unit/domain/customer.test.ts
- 创建 tests/unit/domain/order.test.ts
- 创建 tests/unit/domain/sample.test.ts
- 创建 tests/unit/domain/user.test.ts
- 创建 tests/unit/domain/result.test.ts
- 创建 tests/unit/auth-rbac.test.ts
- 创建 tests/unit/auth-password.test.ts
- 遵循 tests/unit/ 中的现有测试模式

允许的文件：
- tests/unit/*.test.ts（创建新文件）
- lib/domain/*（只读，用于理解接口）
- lib/auth/*（只读，用于理解接口）
- tests/helpers/*（如需要可创建）

禁止的操作：
- 不要编辑现有源文件
- 不要编辑现有测试文件
- 不要运行 git 命令
- 不要删除任何文件
- 不要修改 lib/db/ 或 routes/

验证：
- 每个测试文件后：deno fmt && deno test -A <file>
- 所有测试后：deno task check && deno test -A tests/unit/
- 所有新测试必须通过

报告格式：
# 测试加固报告 — [日期]

## 已创建的测试
| 文件 | 测试数 | 覆盖领域 |
|------|-------|---------------|

## 测试结果
| 文件 | 通过 | 失败 | 跳过 |
|------|------|------|------|

## 验证
| 命令 | 结果 |
|---------|--------|
| deno fmt | ✅ |
| deno task check | ✅ |
| deno test -A tests/unit/ | ✅ |

## 备注
- 任何跳过的测试及原因
- 剩余的覆盖差距
```

---

## 6. E2E 稳定化

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：使用 Playwright 为未测试的 dashboard 和 portal 工作流添加 E2E 测试。

范围：
- 创建 tests/e2e/dashboard/ 目录，包含样品、订单、客户的 CRUD 测试
- 在 tests/pages/ 中为新流程创建页面对象
- 遵循 tests/e2e/ 和 tests/pages/ 中的现有模式
- 重点关注：样品生命周期、订单管理、客户 CRUD、条码接收

允许的文件：
- tests/e2e/**/*.spec.ts（创建新文件）
- tests/pages/*.ts（创建新文件）
- playwright.config.ts（只读）

禁止的操作：
- 不要编辑现有源文件
- 不要编辑现有测试文件
- 不要运行 git 命令
- 不要删除任何文件
- 不要修改 routes/、islands/ 或 components/

验证：
- 开发服务器必须运行：deno task dev
- Chromium 必须已安装：deno task e2e:install
- 每个测试后：node node_modules/@playwright/test/cli.js test <file>
- 所有测试后：deno task e2e
- 所有新测试必须通过

报告格式：
# E2E 稳定化报告 — [日期]

## 已创建的测试
| 文件 | 测试数 | 覆盖的流程 |
|------|-------|--------------|

## 已创建的页面对象
| 文件 | 使用者 |
|------|---------|

## 测试结果
| 测试 | 通过 | 备注 |
|------|------|-------|

## 不稳定的测试
| 测试 | 问题 | 频率 |
|------|-------|-----------|
```

---

## 7. Fresh 2 迁移审计

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：审计所有路由和组件中应更新为 Fresh 2 约定的 Fresh 1 模式。

范围：
- 读取 routes/、islands/、components/ 中的每个 .tsx 和 .ts 文件
- 检查 Fresh 1 模式：Handler export、useSignal()、render()、不带 page() 的 ctx.render()
- 验证 Fresh 2 模式：define.handlers()、define.page()、define.middleware()、define.layout()
- 检查 JSX 模式：class vs className、f-client-nav 用法
- 检查导入模式："fresh" vs "fresh/runtime"

允许的文件：
- routes/**/*.tsx、routes/**/*.ts（只读）
- islands/**/*.tsx（只读）
- components/**/*.tsx（只读）
- utils.ts（只读）

禁止的操作：
- 不要编辑任何文件
- 不要运行 git 命令
- 不要删除任何文件

验证：
- 只读审计；无需验证代码更改

报告格式：
# Fresh 2 迁移审计报告 — [日期]

## 发现的 Fresh 1 模式
| # | 文件:行号 | 模式 | 修复 |
|---|-----------|---------|-----|

## 已验证的 Fresh 2 模式
| # | 文件:行号 | 模式 | 状态 |
|---|-----------|---------|--------|

## 导入问题
| # | 文件:行号 | 问题 | 修复 |
|---|-----------|-------|-----|

## 摘要
- 审阅的文件数：X
- 剩余的 Fresh 1 模式：X
- 导入问题：X
- 所有路由使用 define.*：✅/❌
```

---

## 8. 技能/参考更新

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：更新 agent 技能和参考文件以反映当前代码库状态。

范围：
- 读取 .agents/skills/sams-ai/SKILL.md 和 references/
- 读取 .claude/skills/ 目录
- 与实际源代码进行交叉引用
- 更新架构映射、命令列表和模式描述
- 添加新出现的模式（例如主题切换、现代化路由）

允许的文件：
- .agents/skills/**/*.md（编辑）
- .claude/skills/**/*.md（编辑）
- 源文件（只读，用于交叉引用）

禁止的操作：
- 不要编辑源代码、测试、迁移或配置文件
- 不要运行 git 命令
- 不要删除任何文件
- 不要创建新的技能文件（仅更新现有文件）

验证：
- 每次更新后：deno fmt --check <file>
- 验证行数保持合理（SKILL.md 不超过 500 行）

报告格式：
# 技能/参考更新报告 — [日期]

## 已更新的文件
| 文件 | 所做的更改 |
|------|-------------|

## 交叉引用发现
| 技能声明 | 实际代码 | 已更新？ |
|-------------|-------------|----------|

## 验证
| 文件 | 行数 | 在限制内？ |
|------|-------|---------------|
```

---

## 9. API 文档生成

```text
你在 /home/djch/projects/sams-ai 目录下工作。这是一个 Fresh 2.x + Deno +
PostgreSQL 项目。

目标：为所有 /api/v1/ 端点生成或更新 API 文档。

范围：
- 读取 routes/api/v1/ 中的每个文件
- 记录：方法、路径、认证要求、请求体、响应结构、错误代码
- 与领域函数交叉引用以了解业务逻辑
- 更新 docs/api-reference.md

允许的文件：
- routes/api/v1/**/*.ts（只读）
- lib/domain/*（只读，用于业务逻辑）
- lib/errors.ts（只读，用于错误代码）
- docs/api-reference.md（编辑）

禁止的操作：
- 不要编辑路由源文件
- 不要编辑测试、迁移或配置文件
- 不要运行 git 命令
- 不要删除任何文件

验证：
- 更新后：deno fmt --check docs/api-reference.md
- 验证 routes/api/v1/ 中的所有端点均已记录

报告格式：
# API 文档生成报告 — [日期]

## 已记录的端点
| 方法 | 路径 | 文件 | 状态 |
|--------|------|------|--------|

## 验证
| 检查 | 结果 |
|-------|--------|
| 所有端点已记录 | ✅/❌ |
| deno fmt | ✅ |
| 请求/响应结构准确 | ✅/❌ |

## 备注
- 文档中缺失的端点
- 需要额外文档的复杂业务逻辑端点
```

---

## 使用说明

### 选择提示词

| 任务             | 提示词 # | 预计时间 |
| ---------------- | -------- | -------- |
| 发布前文档审查   | 1        | 1-2 小时 |
| 安全审查         | 4        | 2-3 小时 |
| 添加测试覆盖     | 5        | 3-4 小时 |
| 添加 E2E 测试    | 6        | 4-6 小时 |
| Fresh 2 迁移检查 | 7        | 1-2 小时 |
| 保持技能最新     | 8        | 1 小时   |
| API 文档         | 9        | 1-2 小时 |

### 组合提示词

要进行全面的审计会话，按顺序运行提示词 1-4：

1. 路由审计（发现安全问题）
2. Lib/Domain 审计（发现代码质量问题）
3. 认证/安全审计（深度安全审查）
4. 文档审计（确保文档与发现一致）

### 自定义

将 `[date]` 替换为当前日期。根据需要添加项目特定的上下文：

```text
附加上下文：
- 项目有 43 个未提交的修改文件（用户的 Fresh 现代化工作）
- 不要尝试修复修改文件中的预先存在问题
- 测试凭据：admin / 12345678
- 集成测试需要设置 DATABASE_URL
```
