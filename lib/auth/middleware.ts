import { define } from "../../utils.ts";
import { getSession } from "./session.ts";

const SESSION_COOKIE = "sams_session";
const IS_PRODUCTION = Deno.env.get("DENO_ENV") === "production";
const SECURE_FLAG = IS_PRODUCTION ? "; Secure" : "";

export function getSessionCookieName(): string {
  return SESSION_COOKIE;
}

export function getClientIp(req: Request): string | undefined {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return undefined;
}

function parseCookies(header: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of header.split("; ")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    map.set(part.slice(0, idx).trim(), part.slice(idx + 1));
  }
  return map;
}

export function getSessionId(req: Request): string | undefined {
  const header = req.headers.get("cookie") ?? "";
  return parseCookies(header).get(SESSION_COOKIE);
}

export const authGuard = define.middleware(async (ctx) => {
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

  return ctx.next();
});

export const apiAuth = define.middleware(async (ctx) => {
  const sessionId = getSessionId(ctx.req);

  if (!sessionId) {
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      { status: 401 },
    );
  }

  const session = await getSession(sessionId);
  if (!session) {
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "Session expired" } },
      { status: 401 },
    );
  }

  ctx.state.user = session.user;
  ctx.state.session = session;

  return ctx.next();
});
