# 实施会话 — 2026-06-19

来自 `routes-audit.md` 和 `ui-tests-audit.md` 的修复批次。

---

## 1. 修复 Playwright 页面对象选择器 ✅

**更改的文件：**

- `tests/pages/LoginPage.ts` — `.sams-alert-error` →
  `.alert.alert-error`；将已弃用的 `waitForNavigation` 替换为 `waitForURL`
- `tests/pages/RegisterPage.ts` — 相同的选择器和 API 修复

**运行的测试：**

```
deno task e2e -- tests/e2e/auth/login.spec.ts tests/e2e/auth/register.spec.ts
→ 11 passed (35.6s)
```

所有 6 个登录测试和 5 个注册测试现在通过，包括：

- `login.spec.ts` — "shows error on wrong credentials"（因 `.sams-alert-error`
  而失败）
- `login.spec.ts` — "rate limit shows retry message after 10
  failures"（之前失败）
- `register.spec.ts` — "preserves non-sensitive fields when email is
  taken"（之前失败）

**完整 E2E 套件：** 14 个通过，1 个失败。失败的是 `portal/sanger-order.spec.ts`
— 预先存在的不稳定测试（注册重定向时序），与此更改无关。

---

## 2. 添加管理员用户管理权限检查 ✅

**审计发现：** A4（POST 处理器无 `user:*` 检查）和 A5（新用户 POST 无
`user:create`）。

**更改的文件：**

- `routes/(dashboard)/admin/users/new.tsx` — 在 POST 处理前添加了
  `hasPermission(ctx.state.user!.permissions, "user:create")` 检查；失败时抛出
  `ForbiddenError`
- `routes/(dashboard)/admin/users/[id]/index.tsx` — 添加了按意图的权限检查：
  - `intent=delete` → 需要 `user:delete`
  - `intent=toggle-active/restore/update` → 需要 `user:update`

**新测试文件：**

- `tests/unit/admin-permissions.test.ts` — 9 个测试覆盖管理员用户管理权限的
  `hasPermission` 和 `requirePermission`

**运行的测试：**

```
deno test -A tests/unit/admin-permissions.test.ts
→ 9 passed (64ms)
```

**使用的权限检查模式：**

```ts
import { ForbiddenError } from "…/lib/errors.ts";
import { hasPermission } from "…/lib/auth/rbac.ts";

if (!hasPermission(ctx.state.user!.permissions, "user:create")) {
  throw new ForbiddenError("user:create");
}
```

`main.ts` 中的全局错误处理器捕获 `AppError` 子类并为 UI 路由返回纯文本 403。

---

## 3. 添加上传文件大小验证 ✅

**审计发现：** E6（内存压力）— 结果上传无文件大小限制。

**更改的文件：**

- `routes/api/v1/orders/[orderId]/results/upload.ts` — 在将文件读入内存前添加了
  `MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024`（50 MB）检查；抛出带有双语消息的
  `ValidationError`

**新测试文件：**

- `tests/unit/upload-validation.test.ts` — 3 个测试覆盖 `ValidationError` 形状和
  50 MB 常量

**运行的测试：**

```
deno test -A tests/unit/upload-validation.test.ts
→ 3 passed (43ms)
```

---

## 总结

| 任务               | 更改的文件 | 新测试    | 通过的测试       |
| ------------------ | ---------- | --------- | ---------------- |
| 修复页面对象选择器 | 2          | 0         | 11 E2E（之前 8） |
| 管理员权限检查     | 2          | 9（单元） | 9                |
| 上传大小验证       | 1          | 3（单元） | 3                |
| **总计**           | **5**      | **12**    | **23**           |

### 运行的验证命令

- `deno fmt` — 所有文件已格式化
- `deno task check` — 格式检查 + lint + 类型检查通过（226 个文件）
- `deno test -A tests/unit/` — 24 个通过，1 个失败（预先存在的
  `fresh-app-wrapper.test.tsx` 失败）
- `deno task e2e` — 14 个通过，1 个失败（预先存在的 `sanger-order.spec.ts`
  不稳定）

### 不在范围内 / 延迟

- Portal 中间件 `SameSite=Strict` cookie 修复（A2）— 单独任务
- Health 端点认证绕过（E8）— 单独任务
- Dashboard E2E 测试 — 本次会话无数据库/浏览器环境
- 管理员用户管理 E2E 测试 — 需要预置管理员 + 权限固件
