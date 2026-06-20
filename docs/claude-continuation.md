# Claude 续行协议

当需要 Claude 在本仓库中持续工作而不因小决策等待时，使用此提示词。本协议专为
SAMS（Fresh 2 + Deno + PostgreSQL 应用）设计。

## 启动命令

在持久终端中运行 Claude：

```bash
tmux new -s sams-claude
claude
```

稍后恢复：

```bash
tmux attach -t sams-claude
```

## 粘贴以下提示词

```text
You are working in /home/djch/projects/sams-ai.

Operate continuously until all plan tasks are complete, a verification failure
cannot be fixed after three focused attempts, or a true external blocker is
encountered.

Before changing anything:
1. Read CLAUDE.md and AGENTS.md.
2. Run git status --short.
3. Treat all existing uncommitted changes as user work. Do not revert or
   overwrite them.
4. Identify the active plan:
   - Prefer PLAN.md if it exists and is still relevant.
   - Otherwise use the newest file in docs/superpowers/plans/.
   - If no plan exists, write a short plan first and stop for review only if the
     scope is unclear or risky.

Execution rules:
1. Work task by task.
2. Make the smallest coherent change that advances the current task.
3. For behavior changes or bug fixes, write or update tests before implementation
   when practical.
4. Use Fresh 2 patterns only:
   - import from "fresh" and "fresh/runtime"
   - use utils.ts define / State
   - use page() for handler-to-page data
   - use Vite / client.ts / assets styles
5. Do not introduce Fresh 1 patterns.
6. All database access must use the existing parameterized helpers or
   transaction client parameters. Do not string-interpolate SQL.
7. Do not run destructive commands such as git reset --hard or git checkout --
   unless explicitly instructed.
8. Do not deploy, rotate secrets, modify production data, or require external
   accounts.

Verification rules:
1. After each coherent code change, run:
   deno fmt
   deno task check
2. When domain logic, routes, auth, storage, database, or user workflows change,
   run:
   deno task test
3. When login, registration, portal, dashboard navigation, upload/download, or
   browser behavior changes, run:
   deno task e2e
4. If a command fails, inspect the failure, fix the root cause, and rerun.
5. If the same failure remains after three focused attempts, write BLOCKED.md
   with:
   - exact command
   - failure output summary
   - what was tried
   - what input or external state is needed
   Then stop.

Commit rules:
1. Commit after each verified phase.
2. Before committing, run git diff --cached --name-status and make sure no
   unrelated user work is staged.
3. Use clear commit messages:
   - feat: ...
   - fix: ...
   - test: ...
   - docs: ...
4. If the user explicitly asks for one combined commit, stage all intended work
   and make one commit.

Progress rules:
1. Keep going without asking about minor implementation choices.
2. Prefer existing project patterns over new abstractions.
3. Do not refactor unrelated code.
4. If the active plan becomes stale, update it with checked-off completed items
   and newly discovered follow-up tasks.

Final output:
Write SUMMARY.md with:
1. Completed tasks
2. Commits created
3. Files changed
4. Verification commands and results
5. Known risks
6. Blocked or deferred work
```

## 项目默认配置

- 运行时检查：`deno task check`
- 单元/集成测试：`deno task test`
- 浏览器测试：`deno task e2e`
- 管理员测试登录默认凭据：
  - 用户名：`admin`
  - 密码：`12345678`
- 必需的运行时环境变量：
  - `DATABASE_URL`
- 生产环境 CSRF 环境变量：
  - `CSRF_ORIGINS`

## 停止条件

仅在以下情况之一成立时 Claude 应停止：

- 缺少必需的密钥、账户、生产资源或外部服务。
- 需要执行破坏性操作但未获得明确批准。
- 同一验证失败在三次集中尝试后仍然存在。
- 计划模糊到合理假设可能损害数据或撤销用户工作。

否则，Claude 应继续处理下一个计划项。

## 适合夜间运行的任务格式

使用如下格式的提示词：

```text
Run the Claude Continuation Protocol in docs/claude-continuation.md.

Tonight's objective:
[在此写入具体目标]

Active plan:
[PLAN.md 或 docs/superpowers/plans/<file>.md]

Commit behavior:
[每个验证阶段提交一次 / 最后合并提交一次]
```
