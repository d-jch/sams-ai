import { App, csrf, HttpError, staticFiles } from "fresh";
import { define, type State } from "./utils.ts";
import { AppError } from "./lib/errors.ts";
import { checkDatabase } from "./lib/db/pool.ts";

export const app = new App<State>();

app.use(staticFiles());
const isDev = Deno.env.get("DENO_ENV") !== "production";
app.use(
  csrf({
    origin: isDev
      ? [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:8000",
      ]
      : [],
  }),
);

app.use(define.middleware(async (ctx) => {
  const start = performance.now();
  const requestId = crypto.randomUUID();
  ctx.state.requestId = requestId;

  try {
    const response = await ctx.next();
    const duration = performance.now() - start;
    response.headers.set("X-Request-Id", requestId);
    console.log(
      `${ctx.req.method} ${ctx.url.pathname} ${response.status} ${
        duration.toFixed(1)
      }ms`,
    );
    return response;
  } catch (err) {
    console.error(`[ERROR] ${requestId}:`, err);
    if (err instanceof Response) return err;

    if (err instanceof HttpError) {
      return new Response(err.message || String(err.status), {
        status: err.status,
      });
    }

    if (err instanceof AppError) {
      const isApi = ctx.url.pathname.startsWith("/api/");
      if (isApi) {
        return Response.json(
          {
            error: {
              code: err.code,
              message: err.message,
              details: err.details,
              requestId,
            },
          },
          { status: err.status },
        );
      }
      return new Response(`${err.code}: ${err.message}`, {
        status: err.status,
      });
    }

    return Response.json(
      {
        error: {
          code: "INTERNAL",
          message: "Internal server error",
          requestId,
        },
      },
      { status: 500 },
    );
  }
}));

// Fail fast if the database is unreachable (e.g. docker start postgres-test)
await checkDatabase();

app.fsRoutes();
