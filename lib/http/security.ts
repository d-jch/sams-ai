const DEV_CSRF_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:8000",
];

export function csrfOriginsForEnv(
  configuredOrigins = Deno.env.get("CSRF_ORIGINS") ?? "",
  env = Deno.env.get("DENO_ENV") ?? "development",
): string[] {
  if (env !== "production") return DEV_CSRF_ORIGINS;

  const origins = configuredOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (origins.length === 0) {
    throw new Error("CSRF_ORIGINS must be set in production");
  }

  return origins;
}

export function freshCspDirectives(): string[] {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ];
}
