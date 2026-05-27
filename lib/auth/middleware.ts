import { define } from "../../utils.ts";
import { getSession } from "./session.ts";

const SESSION_COOKIE = "sams_session";

export function getSessionCookieName(): string {
  return SESSION_COOKIE;
}

export const authGuard = define.middleware(async (ctx) => {
  const cookies = ctx.req.headers.get("cookie") ?? "";
  const match = cookies.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  const sessionId = match?.[1];

  if (!sessionId) {
    return ctx.redirect("/login");
  }

  const session = await getSession(sessionId);
  if (!session) {
    const response = ctx.redirect("/login");
    response.headers.set(
      "Set-Cookie",
      `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0`,
    );
    return response;
  }

  ctx.state.user = session.user;
  ctx.state.session = session;

  return ctx.next();
});

export const apiAuth = define.middleware(async (ctx) => {
  const cookies = ctx.req.headers.get("cookie") ?? "";
  const match = cookies.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  const sessionId = match?.[1];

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
