# SAMS 整改方案

基于审查报告 10 项发现，结合当前代码实际状态，按优先级分阶段整改。

---

## 第一阶段：上线阻断项（7 项）

### 1.1 SQL 注入修复 — `listSamples` sort 白名单

**文件**: `lib/domain/sample.ts:128-129`

**现状**: `filter.sort` 直接拼入 ORDER BY，攻击者可通过
`?sort=;DROP TABLE samples--` 注入。

**方案**: 白名单映射，拒绝未知字段。

```typescript
const ALLOWED_SORT: Record<string, string> = {
  created_at: "s.created_at",
  updated_at: "s.updated_at",
  sample_code: "s.sample_code",
  status: "s.status",
  sample_name: "s.sample_name",
};
const sortField = ALLOWED_SORT[filter.sort ?? ""] ?? "s.created_at";
const sortOrder = filter.order === "asc" ? "ASC" : "DESC";
```

### 1.2 注册流程消除明文密码回传

**文件**: `routes/(auth)/register.tsx:52-58, 160-162`

**现状**: 第一步把密码 `page({ ..., password })` 传回浏览器，第二步通过 hidden
input 回传。

**方案**:
改为单页表单。账号信息和客户资料在同一步提交，消除跨步骤密码传递。步骤指示器改为纯视觉装饰。

```
POST /register
  → 校验 username/email/password/profile
  → hashPassword(password)
  → INSERT users + user_roles + customers
  → createSession → redirect /portal
```

### 1.3 Dashboard 页面级 RBAC

**文件**: `routes/(dashboard)/_middleware.ts`

**现状**: 仅验证登录，任何已认证用户可访问所有后台页面。

**方案**: 在 authGuard 基础上增加权限检查：

```typescript
import { authGuard } from "../../lib/auth/middleware.ts";
import { hasPermission } from "../../lib/auth/rbac.ts";
import { define } from "../../utils.ts";

export default define.middleware(async (ctx) => {
  await authGuard(ctx);
  const user = ctx.state.user!;
  // 客户角色只能访问 portal，不能访问 dashboard
  if (
    hasPermission(user.permissions, "portal:read") &&
    !hasPermission(user.permissions, "sample:read")
  ) {
    return ctx.redirect("/portal");
  }
});
```

### 1.4 错误处理 — 业务错误返回正确状态码

**文件**: `main.ts:21-28`

**现状**: 所有异常统一返回
500，`NotFoundError`(404)、`ValidationError`(400)、`ConflictError`(409)
全部丢失。

**方案**: 在 catch 中识别 `AppError` 子类：

```typescript
catch (err) {
  console.error(`[ERROR] ${requestId}:`, err);
  if (err instanceof Response) return err;

  if (err instanceof AppError) {
    const isApi = ctx.url.pathname.startsWith("/api/");
    if (isApi) {
      return Response.json(
        { error: { code: err.code, message: err.message, details: err.details, requestId } },
        { status: err.status },
      );
    }
    // 页面请求：根据状态码处理
    if (err.status === 404) return new Response("Not Found", { status: 404 });
    return new Response(err.message, { status: err.status });
  }

  return Response.json(
    { error: { code: "INTERNAL", message: "Internal server error", requestId } },
    { status: 500 },
  );
}
```

### 1.5 CSRF 防护

**文件**: `main.ts`

**方案**: 启用 Fresh 内置 `csrf()` middleware，对所有 POST/PUT/PATCH/DELETE
请求校验 origin：

```typescript
import { csrf } from "fresh/csrf";

app.use(csrf({
  allowedOrigins: ["http://localhost:5173", "http://localhost:8000"],
}));
```

注意：API 路由如果需要被外部调用，可通过单独 middleware 豁免或使用 Bearer
token。

### 1.6 移除默认管理员弱密码

**文件**: `lib/db/seed.ts:21`

**现状**: 硬编码 `admin123`。

**方案**: 从环境变量读取，未设置时生成随机密码并打印到控制台：

```typescript
const defaultPassword = Deno.env.get("SAMS_ADMIN_PASSWORD");
if (!defaultPassword) {
  if (Deno.env.get("DENO_ENV") === "production") {
    throw new Error("SAMS_ADMIN_PASSWORD must be set in production");
  }
  console.warn("⚠ No SAMS_ADMIN_PASSWORD set, using generated password");
}
const password = defaultPassword ?? crypto.randomUUID().slice(0, 16);
const passwordHash = await hashPassword(password);
// ... insert ...
if (!defaultPassword) {
  console.log(
    `⚠ Admin password: ${password} (save this, it won't be shown again)`,
  );
}
```

### 1.7 格式化 — `deno fmt`

**现状**: 47/71 文件未格式化。

**方案**: 一次性执行 `deno fmt`，然后在 CI 中强制 `deno fmt --check`。

---

## 第二阶段：数据一致性（5 项）

### 2.1 编号生成改为数据库安全方案

**文件**: `lib/domain/sample.ts`(createSample),
`lib/domain/order.ts`(createOrder),
`routes/(auth)/register.tsx`(generateCustomerCode)

**现状**: `MAX()+1` 和随机数，并发下会撞唯一键。

**方案**: 使用 PostgreSQL 序列 + 日期分区：

```sql
-- 新增迁移 005_sequences.sql
CREATE SEQUENCE sample_code_seq START 1;
CREATE SEQUENCE order_code_seq START 1;
```

```typescript
// 编号生成改为：
const row = await queryOne<{ code: string }>`
  SELECT 'SAM-' || TO_CHAR(now(), 'YYYYMMDD') || '-' ||
         LPAD(nextval('sample_code_seq')::text, 4, '0') as code
`;
```

客户编号使用 `customer_code_seq` 序列替代随机数。

### 2.2 增加数据库约束

**文件**: 新增迁移 `005_constraints.sql`

```sql
-- 状态字段 CHECK 约束
ALTER TABLE samples ADD CONSTRAINT chk_sample_status
  CHECK (status IN ('registered','received','qc_pending','qc_passed','qc_failed',
                     'in_storage','in_prep','sequencing','analysis','completed',
                     'archived','destroyed','returned'));

ALTER TABLE orders ADD CONSTRAINT chk_order_status
  CHECK (status IN ('draft','quoted','confirmed','in_progress','completed',
                     'cancelled','invoiced','paid'));

ALTER TABLE orders ADD CONSTRAINT chk_order_priority
  CHECK (priority IN ('low','normal','high','urgent'));

ALTER TABLE samples ADD CONSTRAINT chk_qc_status
  CHECK (qc_status IN ('pending','passed','failed'));

-- 数值范围约束
ALTER TABLE samples ADD CONSTRAINT chk_volume CHECK (volume_ul IS NULL OR volume_ul >= 0);
ALTER TABLE samples ADD CONSTRAINT chk_concentration CHECK (concentration_ng_ul IS NULL OR concentration_ng_ul >= 0);
ALTER TABLE samples ADD CONSTRAINT chk_rin CHECK (rin_score IS NULL OR (rin_score >= 0 AND rin_score <= 10));

-- updated_at 自动更新 trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_samples_updated_at BEFORE UPDATE ON samples
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

### 2.3 关键操作纳入事务

**文件**: `lib/domain/sample.ts`

**现状**: `transitionSampleStatus` 更新样本 +
写审计日志不在同一事务；`recordCustodyEvent` 同理。

**方案**: 用 `withTransaction` 包装多步写操作：

```typescript
export async function transitionSampleStatus(id, newStatus, userId, notes?) {
  return await withTransaction(async (tx) => {
    const existing = await tx.queryOne(...);
    // ... update sample ...
    await tx.execute`INSERT INTO audit_log ...`;
    return rowToSample(row);
  });
}
```

需要改造 `query.ts` 支持事务内查询（传入 tx client 而非使用全局 pool）。

### 2.4 补齐审计覆盖

**文件**: `lib/domain/sample.ts`, `lib/auth/session.ts`, `routes/api/v1/`

**现状**: 仅 8 处 `logAudit` 调用，缺 custody/QC/登录/权限变更。

**方案**: 在以下位置增加 `logAudit`：

| 操作     | 文件                           | action            |
| -------- | ------------------------------ | ----------------- |
| QC 录入  | `sample.ts:recordQCResult`     | `QC_RECORDED`     |
| 流转事件 | `sample.ts:recordCustodyEvent` | `CUSTODY_EVENT`   |
| 登录成功 | `routes/(auth)/login.tsx`      | `LOGIN`           |
| 登录失败 | `routes/(auth)/login.tsx`      | `LOGIN_FAILED`    |
| 登出     | `routes/(auth)/logout.tsx`     | `LOGOUT`          |
| 用户注册 | `routes/(auth)/register.tsx`   | `USER_REGISTERED` |

### 2.5 客户数据隔离

**文件**: `lib/domain/sample.ts`, `lib/domain/order.ts`

**现状**: `listSamples`/`listOrders` 不限制客户维度，客户角色可看到所有数据。

**方案**: 在查询中增加客户过滤：

```typescript
// 如果用户有 portal:read 但没有 sample:read，限制为自己的数据
if (filter.customerId) {
  conditions.push(`s.customer_id = $${idx++}`);
  args.push(filter.customerId);
}
```

API middleware 中根据角色自动注入 `customerId` 过滤条件。

---

## 第三阶段：代码质量（2 项）

### 3.1 减少 `any` 类型

**文件**: 各 domain 文件中的 `queryOne<any>` 调用

**方案**: 为数据库行定义接口类型：

```typescript
interface SampleRow {
  id: string;
  sample_code: string;
  barcode: string;
  status: string;
  // ...
}
```

逐步替换 `queryOne<any>` → `queryOne<SampleRow>`。

### 3.2 Fresh lint 兼容

**文件**: `deno.json`

**现状**: `deno lint` 报 `fresh-handler-export` 与 Fresh 2 文档冲突。

**方案**: 在 `deno.json` 中禁用该规则：

```json
{
  "lint": {
    "rules": {
      "tags": ["recommended"],
      "exclude": ["fresh-handler-export"]
    }
  }
}
```

---

## 实施顺序

| 步骤 | 内容                    | 预估时间 |
| ---- | ----------------------- | -------- |
| 1    | `deno fmt` 一次性格式化 | 5 min    |
| 2    | 1.1 SQL 注入白名单      | 10 min   |
| 3    | 1.4 错误处理            | 15 min   |
| 4    | 1.2 注册改为单页        | 30 min   |
| 5    | 1.3 Dashboard RBAC      | 15 min   |
| 6    | 1.5 CSRF                | 10 min   |
| 7    | 1.6 移除弱密码          | 10 min   |
| 8    | 2.2 数据库约束迁移      | 20 min   |
| 9    | 2.1 编号序列化          | 15 min   |
| 10   | 2.3 事务包装            | 30 min   |
| 11   | 2.4 审计补齐            | 20 min   |
| 12   | 2.5 客户数据隔离        | 15 min   |
| 13   | 3.1 类型安全            | 30 min   |
| 14   | 3.2 lint 配置           | 5 min    |

总计约 4 小时。前 7 项（第一阶段）约 1.5 小时，完成后即可安全上线内部使用。

---

## 验证方式

每完成一项整改，执行：

1. `deno fmt --check` — 格式化通过
2. `deno check main.ts` — 类型检查通过
3. `deno task dev` — 启动无报错
4. `deno run --allow-all /tmp/test-samples.ts` — E2E 测试通过
5. 手动验证：
   - 注册流程不再回传密码（查看页面源码）
   - 访问 `/samples` 时用 customer 角色应被重定向
   - API 返回 404/400 而非 500
   - `?sort=invalid` 不导致 SQL 错误
