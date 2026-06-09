export function hasPermission(
  userPermissions: string[],
  required: string,
): boolean {
  if (userPermissions.includes("*")) return true;
  if (userPermissions.includes(required)) return true;

  const [resource] = required.split(":");
  if (userPermissions.includes(`${resource}:*`)) return true;

  return false;
}

export function requirePermission(
  userPermissions: string[],
  required: string,
): void {
  if (!hasPermission(userPermissions, required)) {
    throw new Response(
      JSON.stringify({
        error: {
          code: "FORBIDDEN",
          message: `Missing permission: ${required}`,
        },
      }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }
}
