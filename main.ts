import { App, csp, csrf, HttpError, staticFiles, trailingSlashes } from "fresh";
import { define, type State } from "./utils.ts";
import { AppError } from "./lib/errors.ts";
import { checkDatabase } from "./lib/db/pool.ts";
import { csrfOriginsForEnv, freshCspDirectives } from "./lib/http/security.ts";

export const app = new App<State>();

// --- Error handlers (registered first, wrap the entire middleware chain) ---

app.onError(
  "/api",
  define.middleware((ctx) => {
    const err = ctx.error;
    const requestId = ctx.state.requestId ?? "unknown";

    if (err instanceof Response) return err;

    if (err instanceof HttpError) {
      return Response.json(
        { error: { code: "HTTP_ERROR", message: err.message, requestId } },
        { status: err.status },
      );
    }

    if (err instanceof AppError) {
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
  }),
);

app.onError(
  "*",
  define.middleware((ctx) => {
    const err = ctx.error;

    if (err instanceof Response) return err;

    if (err instanceof HttpError) {
      return new Response(err.message || String(err.status), {
        status: err.status,
      });
    }

    if (err instanceof AppError) {
      return new Response(`${err.code}: ${err.message}`, {
        status: err.status,
      });
    }

    return new Response("Internal server error", { status: 500 });
  }),
);

app.notFound(
  define.middleware((ctx) => {
    const isApi = ctx.url.pathname.startsWith("/api/");
    if (isApi) {
      return Response.json(
        { error: { code: "NOT_FOUND", message: "Not found" } },
        { status: 404 },
      );
    }
    return new Response("Not Found", { status: 404 });
  }),
);

// --- Middleware ---

app.use(staticFiles());
app.use(trailingSlashes("never"));
app.use(csp({ csp: freshCspDirectives() }));
app.use(
  csrf({
    origin: csrfOriginsForEnv(),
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
    const duration = performance.now() - start;
    console.error(
      `[ERROR] ${ctx.req.method} ${ctx.url.pathname} ${
        duration.toFixed(1)
      }ms ${requestId}:`,
      err,
    );
    throw err;
  }
}));

// Fail fast if the database is unreachable (e.g. docker start postgres-test)
await checkDatabase();

app.fsRoutes();
