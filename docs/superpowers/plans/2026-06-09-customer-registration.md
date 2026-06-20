# 客户注册实现计划

> **致 AI 工作者：** 必需子技能：使用
> superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans
> 逐任务实施此计划。步骤使用复选框 (`- [ ]`) 语法进行跟踪。

**目标：**
用邮箱登录替代客户自选用户名，要求提供手机号，提供即时密码确认反馈，并在出错后保留非敏感注册值。

**架构：**
保留数据库用户名约定以兼容员工，并为客户记录生成不透明的用户名。将注册表单移入
Preact island 进行客户端验证，同时将所有权威验证保留在 Fresh 路由处理器中。

**技术栈：** Deno、Fresh 2.x、Preact islands、PostgreSQL、Playwright

---

### 任务 1：在 E2E 测试中描述注册行为

**文件：**

- 修改：`tests/pages/RegisterPage.ts`
- 修改：`tests/pages/LoginPage.ts`
- 修改：`tests/e2e/auth/register.spec.ts`
- 修改：`tests/e2e/portal/sanger-order.spec.ts`

- [ ] 移除注册用户名定位器，添加手机号和密码匹配消息定位器。
- [ ] 更改注册辅助函数以接受邮箱并填充所有必需的客户字段。
- [ ] 添加断言：无用户名字段、手机号必填、即时不匹配反馈、重复邮箱后保留值、邮箱登录成功。
- [ ] 运行 `deno task e2e -- tests/e2e/auth/register.spec.ts`
      并确认新测试在当前表单上失败。

### 任务 2：实现交互式注册表单

**文件：**

- 创建：`islands/RegistrationForm.tsx`
- 修改：`routes/(auth)/register.tsx`

- [ ] 定义路由和 island 共享的类型化非敏感表单值。
- [ ] 在 island 中渲染账户和公司字段，不含用户名输入框。
- [ ] 使用 Preact state
      跟踪两个密码值，确认开始后显示内联匹配或不匹配消息，并在不匹配时禁用提交。
- [ ] 在 HTML 中标记手机号为必填，并在每次渲染时保持密码字段为空。

### 任务 3：更新服务端注册和登录

**文件：**

- 修改：`routes/(auth)/register.tsx`
- 修改：`routes/(auth)/login.tsx`

- [ ] 要求手机号，并在每次验证或重复邮箱错误时返回提交的非敏感值。
- [ ] 在现有 64 字符数据库限制内生成不透明的内部用户名。
- [ ] 通过邮箱检查重复注册，并相应更新审计详情。
- [ ] 在登录标识符字段中接受邮箱或用户名，更新标签和错误信息，不更改员工用户名登录。

### 任务 4：验证完整变更

**文件：**

- 验证所有修改的文件。

- [ ] 运行 `deno fmt`。
- [ ] 运行 `deno task check`。
- [ ] 运行 `deno task e2e -- tests/e2e/auth/register.spec.ts`。
- [ ] 运行 `deno task e2e -- tests/e2e/portal/sanger-order.spec.ts`。
- [ ] 检查 `git diff --check` 和最终差异以发现意外更改。
