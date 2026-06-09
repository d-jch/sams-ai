import { define } from "../utils.ts";
import { getSession } from "../lib/auth/session.ts";
import { getSessionCookieName } from "../lib/auth/middleware.ts";

function getSessionId(req: Request): string | undefined {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split("; ")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === getSessionCookieName()) {
      return part.slice(idx + 1);
    }
  }
  return undefined;
}

export const handler = define.handlers({
  async GET(ctx) {
    const sessionId = getSessionId(ctx.req);
    if (sessionId) {
      const session = await getSession(sessionId);
      if (session) {
        const perms = session.user.permissions;
        const dest =
          perms.includes("portal:read") && !perms.includes("sample:read")
            ? "/portal"
            : "/samples";
        return ctx.redirect(dest);
      }
    }
    return ctx.redirect("/login");
  },
});
