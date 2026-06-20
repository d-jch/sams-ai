import { define } from "../../utils.ts";

export const handler = define.handlers({
  GET(ctx) {
    return ctx.redirect("/portal/my-orders", 302);
  },
});
