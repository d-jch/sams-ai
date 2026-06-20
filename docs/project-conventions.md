# SAMS Project Conventions

**Date:** 2026-06-19 **Scope:** Coding standards, patterns, and conventions for
the SAMS codebase

---

## 1. Language and Runtime

- **Runtime:** Deno (latest stable)
- **Language:** TypeScript with strict mode
- **Module system:** ES modules (`import`/`export`)
- **JSX:** Preact (`@preact/signals` for reactive state)
- **No Node.js APIs** — use Deno standard library (`@std/*`)

---

## 2. Framework Conventions (Fresh 2.x)

### Route File Structure

```
routes/
├── _app.tsx                    # Root HTML shell (one per app)
├── _middleware.ts              # Root middleware (if needed)
├── (group)/
│   ├── _middleware.ts          # Group middleware
│   ├── _layout.tsx             # Group layout wrapper
│   ├── index.tsx               # /group
│   ├── [id]/index.tsx          # /group/:id
│   └── [id]/edit.tsx           # /group/:id/edit
```

### Handler Patterns

```typescript
// Route handler — use define.handlers()
import { define } from "../../utils.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const data = await fetchData();
    return ctx.render({ data });
  },
  async POST(ctx) {
    const form = await ctx.request.formData();
    // ... process form
    return new Response(null, {
      status: 303,
      headers: { Location: "/redirect" },
    });
  },
});

// Page component — use define.page()
export default define.page<typeof handler>(({ data }) => {
  return <div>{/* render */}</div>;
});
```

### Middleware Pattern

```typescript
import { define } from "../../utils.ts";

export default define.middleware(async (ctx) => {
  // Pre-handler logic
  const session = await getSessionFromCookie(ctx.request);
  if (!session) {
    return new Response(null, { status: 302, headers: { Location: "/login" } });
  }
  ctx.state.user = session.user;
  ctx.state.session = session;
  return ctx.next();
});
```

### Layout Pattern

```typescript
import { define } from "../../utils.ts";
import { Sidebar } from "../../components/Sidebar.tsx";

export default define.layout<typeof handler>(({ Component, ...ctx }) => {
  return (
    <Sidebar user={ctx.state.user} currentPath={ctx.url.pathname}>
      <Component />
    </Sidebar>
  );
});
```

---

## 3. Database Conventions

### Query Style

Always use parameterized tagged-template literals. **Never** string-interpolate
SQL.

```typescript
// ✅ Correct
const users = await query<User>`SELECT * FROM users WHERE id = ${userId}`;

// ✅ Correct — dynamic table/column names (whitelist first)
const validColumns = ["name", "email", "created_at"];
const column = validColumns.includes(sort) ? sort : "created_at";
const results =
  await query`SELECT * FROM users ORDER BY ${column} ${direction}`;

// ❌ WRONG — SQL injection risk
const results = await query(`SELECT * FROM users ORDER BY ${userInput}`);
```

### Mapper Functions

Every domain file has a `rowToXxx()` mapper function that converts DB rows to
typed entities:

```typescript
function rowToCustomer(row: Record<string, unknown>): Customer {
  return {
    id: row.id as string,
    customerCode: row.customer_code as string,
    name: row.name as string,
    // ... map all fields
  };
}
```

### Soft Delete Pattern

```typescript
// Soft delete — sets deleted_at and deleted_by
await execute`UPDATE customers SET deleted_at = NOW(), deleted_by = ${userId} WHERE id = ${id}`;

// Query filter — always exclude soft-deleted rows
const customers = await query`SELECT * FROM customers WHERE deleted_at IS NULL`;
```

### Audit Logging

```typescript
import { logAudit } from "../audit.ts";

await logAudit({
  userId,
  action: "CREATE",
  entityType: "customer",
  entityId: customer.id,
  changes: { name: customer.name, type: customer.type },
  ipAddress: getClientIp(ctx.request),
  userAgent: ctx.request.headers.get("user-agent") ?? undefined,
});
```

---

## 4. Auth Conventions

### Permission Format

Permissions use `resource:action` format:

- `sample:read`, `sample:create`, `sample:update`, `sample:delete`
- `order:read`, `order:create`, `order:update`
- `customer:read`, `customer:create`, `customer:update`, `customer:delete`
- `user:read`, `user:create`, `user:update`, `user:delete`
- `result:upload`, `result:read`, `result:delete`
- `portal:read`, `sample:own`, `order:own`

Wildcards:

- `*` — superadmin, all permissions
- `resource:*` — all actions on a resource (e.g., `sample:*`)

### Permission Checking in Routes

```typescript
import { requirePermission } from "../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    requirePermission(ctx.state.user?.permissions, "sample:read");
    // ... proceed
  },
});
```

### Portal Ownership Check

```typescript
// Portal routes must verify the resource belongs to the logged-in customer
const customer = await getPortalCustomer(ctx.state.user!.id);
if (!customer) throw new NotFoundError("Customer", "for current user");

const order = await getOrderById(orderId);
if (order.customerId !== customer.id) {
  throw new ForbiddenError("Not your order");
}
```

---

## 5. Error Handling Conventions

### Error Classes

Use the `AppError` hierarchy from `lib/errors.ts`:

```typescript
import { ForbiddenError, NotFoundError, ValidationError } from "../errors.ts";

// 404 — resource not found
throw new NotFoundError("Sample", sampleId);

// 400 — validation failure
throw new ValidationError("样品名称不能为空");

// 403 — permission denied
throw new ForbiddenError("sample:delete");

// 409 — state conflict
throw new ConflictError("订单已提交，无法删除");
```

### Error Response Format

API routes return structured JSON:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Sample abc-123 not found",
    "requestId": "uuid-here"
  }
}
```

UI routes return plain text error messages.

---

## 6. Frontend Conventions

### Component vs Island

- **Components** (`components/`) — server-rendered only, no client interactivity
- **Islands** (`islands/`) — hydrated on the client, can use browser APIs and
  event handlers

### Props Interface

Every component/island defines a typed props interface:

```typescript
interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md";
}

export function StatusBadge({ status, size = "sm" }: StatusBadgeProps) {
  // ...
}
```

### Styling

- Use Tailwind CSS utility classes
- Use DaisyUI component classes (`btn`, `card`, `table`, `badge`, `alert`)
- Dark theme by default (`data-theme="dark"`)
- Chinese UI text for all user-facing strings
- Inline SVG icons (no icon library)

### Form Pattern

```tsx
<form method="POST" f-client-nav={false}>
  {/* f-client-nav={false} for full-page navigation on submit */}
  <input type="text" name="fieldName" required />
  <button type="submit" class="btn btn-primary">提交</button>
</form>;
```

### Redirect Pattern

After successful POST, redirect with 303:

```typescript
return new Response(null, {
  status: 303,
  headers: { Location: `/samples/${sample.id}` },
});
```

---

## 7. Naming Conventions

### Files

- Routes: `kebab-case.tsx` (e.g., `my-orders/index.tsx`)
- Components: `PascalCase.tsx` (e.g., `StatusBadge.tsx`)
- Islands: `PascalCase.tsx` (e.g., `BarcodeScanner.tsx`)
- Domain: `snake_case.ts` (e.g., `sanger_reactions.ts`) or `kebab-case.ts`
  (e.g., `result-cleanup.ts`)
- Migrations: `NNN_snake_case.sql` (e.g., `001_create_users.sql`)

### Variables and Functions

- `camelCase` for variables and functions
- `PascalCase` for types, interfaces, and classes
- `UPPER_SNAKE_CASE` for constants

### Database

- `snake_case` for table and column names
- `UUID` primary keys for all major entities
- `BIGSERIAL` for audit/sequence tables
- Prefix `_` for internal columns (e.g., `_id`)

---

## 8. Testing Conventions

### Unit Tests

```typescript
// tests/unit/feature.test.ts
import { assertEquals } from "@std/assert";

Deno.test("descriptive test name", () => {
  const result = functionUnderTest(input);
  assertEquals(result, expected);
});
```

### Integration Tests

```typescript
// tests/integration/feature.test.ts
import { assertEquals } from "@std/assert";

Deno.test("descriptive test name", async () => {
  // Setup
  const user = await createTestUser();
  try {
    // Act
    const result = await domainFunction(user.id);
    // Assert
    assertEquals(result.status, "expected");
  } finally {
    // Cleanup
    await cleanupTestUser(user.id);
  }
});
```

### E2E Tests

```typescript
// tests/e2e/feature.spec.ts
import { expect, test } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage.ts";

test("descriptive test name", async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login("admin", "12345678");
  await expect(page).toHaveURL(/\/samples/);
});
```

### Page Objects

```typescript
// tests/pages/SampleListPage.ts
import { type Locator, type Page } from "@playwright/test";

export class SampleListPage {
  readonly page: Page;
  readonly searchInput: Locator;

  constructor(page: Page) {
    this.page = page;
    this.searchInput = page.locator('input[name="q"]');
  }

  async goto() {
    await this.page.goto("/samples");
    await this.page.waitForLoadState("networkidle");
  }
}
```

---

## 9. Git Conventions

### Commit Messages

```
type: short description

Optional body explaining why, not what.
```

Types: `feat`, `fix`, `test`, `docs`, `refactor`, `chore`, `cleanup`

### Branch Naming

```
feat/short-description
fix/issue-description
docs/what-changed
```

### Pre-commit Checks

Always run before committing:

```bash
deno fmt
deno task check
```

---

## 10. Environment Conventions

### Required Variables

- `DATABASE_URL` — must be set at runtime

### Optional Variables

- `DENO_ENV` — `development` (default) or `production`
- `CSRF_ORIGINS` — required in production, comma-separated
- `DB_POOL_SIZE` — default 20
- `STORAGE_DRIVER` — `local` (default) or `s3`

### .env Files

- `.env` — gitignored, local development
- `.env.example` — committed, documents required variables
- Never commit real credentials

---

## 11. Documentation Conventions

### Code Comments

- Comment **why**, not **what**
- Use Chinese comments for business logic (matching UI language)
- Use English comments for technical explanations
- No JSDoc — TypeScript types are self-documenting

### File Headers

No file headers required. The file path and imports provide sufficient context.

### API Documentation

Document new endpoints in `docs/api-reference.md` following the existing format.
