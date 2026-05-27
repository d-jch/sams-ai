import { App, staticFiles } from "fresh";
import { define, type State } from "./utils.ts";

export const app = new App<State>();

app.use(staticFiles());

app.use(define.middleware(async (ctx) => {
  const start = performance.now();
  const requestId = crypto.randomUUID();
  ctx.state.requestId = requestId;

  try {
    const response = await ctx.next();
    const duration = performance.now() - start;
    response.headers.set("X-Request-Id", requestId);
    console.log(
      `${ctx.req.method} ${ctx.url.pathname} ${response.status} ${duration.toFixed(1)}ms`,
    );
    return response;
  } catch (err) {
    console.error(`[ERROR] ${requestId}:`, err);
    if (err instanceof Response) return err;
    return new Response(
      JSON.stringify({ error: "Internal server error", requestId }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}));

app.fsRoutes();
