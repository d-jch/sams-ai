import { define } from "../../utils.ts";
import { getSession } from "../../lib/auth/session.ts";
import {
  getSessionCookieName,
  getSessionId,
} from "../../lib/auth/middleware.ts";
import { hasPermission } from "../../lib/auth/rbac.ts";

export default define.middleware(async (ctx) => {
  const sessionId = getSessionId(ctx.req);

  if (!sessionId) return ctx.redirect("/login");

  const session = await getSession(sessionId);
  if (!session) {
    const response = ctx.redirect("/login");
    response.headers.set(
      "Set-Cookie",
      `${getSessionCookieName()}=; Path=/; HttpOnly; Max-Age=0`,
    );
    return response;
  }

  ctx.state.user = session.user;
  ctx.state.session = session;

  // Non-customer roles go to the main dashboard
  if (!hasPermission(session.user.permissions, "portal:read")) {
    return ctx.redirect("/samples");
  }

  return ctx.next();
});
