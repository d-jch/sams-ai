import { define } from "../utils.ts";
import { getSession } from "../lib/auth/session.ts";
import { getSessionId } from "../lib/auth/middleware.ts";
import { getAuthenticatedHome } from "../lib/auth/access.ts";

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
