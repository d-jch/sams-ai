import { hasPermission } from "./rbac.ts";

export const dashboardDestinations = [
  { prefix: "/lab", permission: "lab:read" },
  { prefix: "/samples", permission: "sample:read" },
  { prefix: "/orders", permission: "order:read" },
  { prefix: "/customers", permission: "customer:read" },
  { prefix: "/equipment", permission: "equipment:read" },
  { prefix: "/reagents", permission: "reagent:read" },
  { prefix: "/reports", permission: "report:read" },
  { prefix: "/admin/users", permission: "user:read" },
] as const;

export function getAuthenticatedHome(
  permissions: string[],
): string | null {
  // Dashboard users (staff) take priority over portal
  const destination = dashboardDestinations.find(({ permission }) =>
    hasPermission(permissions, permission)
  );
  if (destination) return destination.prefix;

  if (hasPermission(permissions, "portal:read")) {
    return "/portal";
  }

  return null;
}

export function canAccessDashboardPath(
  permissions: string[],
  pathname: string,
): boolean {
  const destination = dashboardDestinations.find(({ prefix }) =>
    pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  return destination
    ? hasPermission(permissions, destination.permission)
    : false;
}
