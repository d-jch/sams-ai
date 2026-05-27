import { define } from "../../utils.ts";
import { deleteSession } from "../../lib/auth/session.ts";
import { getSessionCookieName } from "../../lib/auth/middleware.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const cookies = ctx.req.headers.get("cookie") ?? "";
    const match = cookies.match(new RegExp(`${getSessionCookieName()}=([^;]+)`));
    if (match?.[1]) {
      await deleteSession(match[1]);
    }
    const response = ctx.redirect("/login");
    response.headers.set(
      "Set-Cookie",
      `${getSessionCookieName()}=; Path=/; HttpOnly; Max-Age=0`,
    );
    return response;
  },
});
