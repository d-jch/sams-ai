import {
  csrfOriginsForEnv,
  freshCspDirectives,
} from "../../lib/http/security.ts";

function assertEquals<T>(actual: T, expected: T) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

Deno.test("csrfOriginsForEnv uses local Fresh development origins", () => {
  assertEquals(csrfOriginsForEnv(undefined, "development"), [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:8000",
  ]);
});

Deno.test("csrfOriginsForEnv parses comma-separated production origins", () => {
  assertEquals(
    csrfOriginsForEnv(
      "https://sams.example.com, https://lab.example.com ,,",
      "production",
    ),
    ["https://sams.example.com", "https://lab.example.com"],
  );
});

Deno.test("csrfOriginsForEnv rejects production without configured origins", () => {
  try {
    csrfOriginsForEnv("", "production");
  } catch (err) {
    if (
      err instanceof Error &&
      err.message === "CSRF_ORIGINS must be set in production"
    ) {
      return;
    }
    throw err;
  }

  throw new Error("Expected production CSRF origin validation to throw");
});

Deno.test("freshCspDirectives allows Fresh, Google Fonts, and same-origin assets", () => {
  assertEquals(freshCspDirectives(), [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ]);
});
