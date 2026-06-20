import { hasPermission, requirePermission } from "../../lib/auth/rbac.ts";

function assert(ok: boolean, msg: string) {
  if (!ok) throw new Error(`Assertion failed: ${msg}`);
}

function assertThrows(fn: () => void, msg: string) {
  try {
    fn();
    throw new Error(`Expected throw but did not: ${msg}`);
  } catch {
    // expected
  }
}

// --- hasPermission: admin user management ---

Deno.test("user:create is granted by exact permission", () => {
  assert(
    hasPermission(["user:create"], "user:create"),
    "exact match should grant",
  );
});

Deno.test("user:create is granted by wildcard", () => {
  assert(hasPermission(["*"], "user:create"), "global wildcard should grant");
  assert(
    hasPermission(["user:*"], "user:create"),
    "resource wildcard should grant",
  );
});

Deno.test("user:create is NOT granted by user:read", () => {
  assert(
    !hasPermission(["user:read"], "user:create"),
    "user:read should not grant user:create",
  );
});

Deno.test("user:update is granted by exact permission", () => {
  assert(
    hasPermission(["user:update"], "user:update"),
    "exact match should grant",
  );
});

Deno.test("user:update is NOT granted by user:read", () => {
  assert(
    !hasPermission(["user:read"], "user:update"),
    "user:read should not grant user:update",
  );
});

Deno.test("user:delete is granted by exact permission", () => {
  assert(
    hasPermission(["user:delete"], "user:delete"),
    "exact match should grant",
  );
});

Deno.test("user:delete is NOT granted by user:update", () => {
  assert(
    !hasPermission(["user:update"], "user:delete"),
    "user:update should not grant user:delete",
  );
});

// --- requirePermission: throws on missing ---

Deno.test("requirePermission throws Response(403) when permission missing", () => {
  assertThrows(
    () => requirePermission(["user:read"], "user:create"),
    "should throw for missing permission",
  );
});

Deno.test("requirePermission does not throw when permission present", () => {
  requirePermission(["user:create"], "user:create");
  requirePermission(["*"], "user:delete");
  requirePermission(["user:*"], "user:update");
});
