import { getSessionCookieName } from "../../lib/auth/middleware.ts";
import { getSession } from "../../lib/auth/session.ts";
import { hasPermission } from "../../lib/auth/rbac.ts";
import { define } from "../../utils.ts";

const SESSION_COOKIE = getSessionCookieName();
const IS_PRODUCTION = Deno.env.get("DENO_ENV") === "production";
const SECURE_FLAG = IS_PRODUCTION ? "; Secure" : "";

function getSessionId(req: Request): string | undefined {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split("; ")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === SESSION_COOKIE) {
      return part.slice(idx + 1);
    }
  }
  return undefined;
}

export default define.middleware(async (ctx) => {
  const sessionId = getSessionId(ctx.req);

  if (!sessionId) {
    return ctx.redirect("/login");
  }

  const session = await getSession(sessionId);
  if (!session) {
    const response = ctx.redirect("/login");
    response.headers.set(
      "Set-Cookie",
      `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${SECURE_FLAG}`,
    );
    return response;
  }

  ctx.state.user = session.user;
  ctx.state.session = session;

  const user = ctx.state.user;
  // Customer role (portal:read but no sample:read) → redirect to portal
  if (
    hasPermission(user.permissions, "portal:read") &&
    !hasPermission(user.permissions, "sample:read")
  ) {
    return ctx.redirect("/portal");
  }

  return ctx.next();
});
