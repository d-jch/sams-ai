import {
  canAccessDashboardPath,
  getAuthenticatedHome,
} from "../../lib/auth/access.ts";

function assertEquals<T>(actual: T, expected: T) {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

Deno.test("customer permissions always route to the customer portal", () => {
  assertEquals(
    getAuthenticatedHome(["portal:read", "sample:own", "order:own"]),
    "/portal",
  );
});

Deno.test("roleless users have no authenticated home", () => {
  assertEquals(getAuthenticatedHome([]), null);
});

Deno.test("dashboard routes require their matching read permission", () => {
  assertEquals(canAccessDashboardPath(["customer:read"], "/customers"), true);
  assertEquals(canAccessDashboardPath(["sample:read"], "/customers"), false);
  assertEquals(canAccessDashboardPath(["*"], "/customers"), true);
});
