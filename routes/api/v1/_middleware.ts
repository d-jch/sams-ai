import { define } from "../../../utils.ts";
import { apiAuth } from "../../../lib/auth/middleware.ts";

export default define.middleware(async (ctx) => {
  // Health endpoint is public; skip authentication.
  if (ctx.url.pathname === "/api/v1/health") {
    return ctx.next();
  }
  return await apiAuth(ctx);
});
