import { define } from "../../utils.ts";
import { deleteSession } from "../../lib/auth/session.ts";
import {
  getClientIp,
  getSessionCookieName,
  getSessionId,
} from "../../lib/auth/middleware.ts";
import { logAudit } from "../../lib/audit.ts";

const IS_PRODUCTION = Deno.env.get("DENO_ENV") === "production";
const SECURE_FLAG = IS_PRODUCTION ? "; Secure" : "";

export const handler = define.handlers({
  async GET(ctx) {
    const sessionId = getSessionId(ctx.req);
    if (sessionId) {
      if (ctx.state.user) {
        await logAudit({
          userId: ctx.state.user.id,
          action: "LOGOUT",
          entityType: "user",
          entityId: ctx.state.user.id,
          ipAddress: getClientIp(ctx.req),
          userAgent: ctx.req.headers.get("user-agent") ?? undefined,
        });
      }
      await deleteSession(sessionId);
    }
    const response = ctx.redirect("/login");
    response.headers.set(
      "Set-Cookie",
      `${getSessionCookieName()}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${SECURE_FLAG}`,
    );
    return response;
  },
});
