import { define } from "../utils.ts";
import { getSession } from "../lib/auth/session.ts";
import { getSessionCookieName } from "../lib/auth/middleware.ts";
import { getAuthenticatedHome } from "../lib/auth/access.ts";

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
        const destination = getAuthenticatedHome(session.user.permissions);
        return ctx.redirect(destination ?? "/logout");
      }
    }
    return ctx.redirect("/login");
  },
});
