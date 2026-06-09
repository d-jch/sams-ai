import { define } from "../../utils.ts";
import { deleteSession } from "../../lib/auth/session.ts";
import {
  getClientIp,
  getSessionCookieName,
} from "../../lib/auth/middleware.ts";
import { logAudit } from "../../lib/audit.ts";

const IS_PRODUCTION = Deno.env.get("DENO_ENV") === "production";
const SECURE_FLAG = IS_PRODUCTION ? "; Secure" : "";

function parseCookies(header: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of header.split("; ")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    map.set(part.slice(0, idx).trim(), part.slice(idx + 1));
  }
  return map;
}

export const handler = define.handlers({
  async GET(ctx) {
    const sessionId = parseCookies(
      ctx.req.headers.get("cookie") ?? "",
    ).get(getSessionCookieName());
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
