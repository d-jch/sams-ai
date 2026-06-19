# Fresh Docs Modernization Design

## Purpose

Modernize SAMS against the Fresh documentation in
`/home/djch/projects/fresh/docs/latest` with a practical, verifiable set of
changes. The work should improve Fresh 2 alignment, navigation behavior,
metadata, security headers, and test coverage without mechanically copying
examples that do not fit the application.

The project is already on Fresh 2 patterns: `App<State>`, shared `define`
helpers from `utils.ts`, Vite, `client.ts`, route groups, layouts, `page()`,
`app.onError()`, `app.notFound()`, `staticFiles()`, and `csrf()` are present.
This design builds on those foundations.

## Documentation Coverage

The review covers every Markdown document under
`/home/djch/projects/fresh/docs/latest`:

- Introduction and getting started: app shape, path aliases, routes, islands.
- Concepts: app, architecture, context, routing, file routing, middleware,
  islands, signals, data fetching, layouts, static files.
- Advanced: app wrapper, define helpers, environment variables, error handling,
  forms, head, layouts, OpenTelemetry, partials, serialization, troubleshooting,
  view transitions, Vite, WebSockets, API reference, builder.
- Plugins: CSRF, CSP, CORS, IP filter, trailing slashes.
- Deployment: production build, Deno Deploy, Docker, Cloudflare Workers, Deno
  Compile.
- Testing: middleware, app wrapper, layout, route handler, and island testing.
- Examples: active links, API routes, common patterns, session management,
  sharing state between islands, daisyUI, Markdown, raw HTML rendering.
- Contributing docs are considered process-only and do not require app changes.

## Goals

1. Make global navigation use Fresh partials correctly and enable view
   transitions where they improve the app shell experience.
2. Normalize URL handling with Fresh's trailing slash middleware.
3. Add page metadata using Fresh's `Head` support so core pages have useful
   browser titles.
4. Improve security headers with Fresh's CSP middleware in a configuration that
   matches the current app, including inline styles and Google Fonts.
5. Keep CSRF protection production-friendly by making allowed origins
   configurable.
6. Add focused tests for Fresh wrapper, middleware, and route behavior that are
   easy to run with Deno.
7. Document deployment and environment assumptions where the official docs
   expose a project-specific gap.

## Non-Goals

- Do not introduce WebSockets, Markdown rendering, daisyUI, Cloudflare Workers,
  Deno Compile, OpenTelemetry, or IP filtering unless a SAMS workflow needs
  them.
- Do not rename every `handler` export to `handlers`; the current Fresh 2 setup
  type-checks and works.
- Do not replace the database/domain layer or change SQL access patterns.
- Do not perform broad route or component directory churn without a clear
  Fresh-specific benefit.
- Do not overwrite or revert existing uncommitted work.

## Proposed Changes

### App Wrapper and Partials

`routes/_app.tsx` should import `Partial` from `fresh/runtime`, keep the global
HTML shell, and wrap `<Component />` in `<Partial name="body">`. The body should
retain `f-client-nav` and add `f-view-transition`.

This aligns the existing client navigation with Fresh's partials model. Without
a named partial boundary, Fresh can still fetch pages, but it cannot perform the
more targeted partial replacement described in the docs.

### Route-Level Partial Optimization

After the global body partial is in place, high-traffic navigation links can use
`f-partial` only where the target page has a stable content boundary and the
optimized route would avoid meaningful repeated rendering.

Initial candidates:

- Dashboard list/detail flows: samples, orders, customers.
- Portal order list/detail/new-order flows.

This should be done selectively. If a page would need a near-duplicate partial
route with little savings, keep full-page partial navigation through the body
partial instead.

### URL Normalization

`main.ts` should import and apply `trailingSlashes("never")` before filesystem
routes are registered. It should be placed after static file serving and before
stateful request middleware is acceptable, but before route handling is
required.

This provides canonical paths for route matching, navigation state, and shared
links.

### Security Headers

`main.ts` should add Fresh's `csp()` middleware. The first implementation should
match the current app instead of forcing an ideal policy:

- Allow same-origin application scripts and styles.
- Allow Fresh-generated inline script/style requirements.
- Allow `https://fonts.googleapis.com` for stylesheets.
- Allow `https://fonts.gstatic.com` for fonts.
- Allow same-origin images plus data URLs if current icons or generated assets
  need them.

If strict nonce mode conflicts with existing inline styles, use an explicit CSP
that preserves current behavior while still narrowing resource origins.

CSRF should remain enabled. Production origins should be configurable through an
environment variable such as `CSRF_ORIGINS`, with development defaults preserved
for local Vite ports.

### Head Metadata

Use `Head` from `fresh/runtime` for page-level titles on core routes. Start with
the pages users see most often:

- `/`, `/login`, `/register`
- `/samples`, `/orders`, `/customers`
- `/portal`, `/portal/my-orders`, `/portal/my-orders/new`, `/portal/profile`
- Detail pages for orders and samples where the title can include a stable
  identifier.

The default title remains in `_app.tsx`. Page titles override it through Fresh's
head de-duplication behavior.

### Forms and Data Fetching

Existing form handlers already use `ctx.req.formData()` and server-side
validation. The modernization should not convert server-first forms into
client-only islands. Where a POST succeeds and the user should not resubmit on
refresh, prefer `303` redirects. Where validation fails, return `page()` with
typed data and preserve user-entered non-sensitive fields.

Password fields and other secrets must not be echoed back through `page()` data.

### Islands and Serialization

Keep islands limited to client interactivity:

- File upload buttons.
- Barcode printing and scanning.
- Sanger reaction editing.
- Delete/return action buttons.
- Registration form interactivity if it materially improves UX.

Do not pass functions, class instances, streams, promises, or large domain
objects into islands. Prefer IDs and small plain data props. Route-local
`(_islands)` folders may be used only when an island is specific to one route
area and moving it reduces top-level clutter without creating confusing import
paths.

### Static Files and Assets

Keep imported CSS in `assets/styles.css` and `client.ts`. Keep URL-addressed
favicons, manifest, and logos in `static/`.

Use root-relative URLs for static assets. If long-lived static assets are linked
from pages and would benefit from cache-busted URLs, use `asset()` from
`fresh/runtime`.

Image optimization plugins are out of scope unless the app introduces large
photographic assets.

### Testing

Add focused tests based on Fresh's testing docs:

- App wrapper test: verifies language, default title, client navigation
  attributes, and body partial output.
- Middleware test: verifies request ID header and trailing slash redirect
  behavior through an `App<State>().handler()` style test.
- Route handler smoke tests for representative API and page routes where
  handlers can be exercised without requiring a full database.

Existing unit, integration, and E2E tests remain the primary regression suite.
If route navigation behavior changes, add or update Playwright coverage for
dashboard and portal navigation.

## Risks

- CSP can break fonts, inline styles, island hydration, or file upload flows if
  too strict. Start with a policy that matches current resource usage and verify
  in browser/E2E before tightening.
- `f-view-transition` can expose visual layout issues. It should be easy to
  disable if it causes jarring transitions.
- `trailingSlashes("never")` introduces redirects for slash-suffixed URLs. API
  clients should be checked if they use trailing slashes.
- Partial routes can add maintenance overhead if overused. Use them only where
  they remove meaningful repeated rendering.
- The working tree is already dirty. Changes must be reviewed file-by-file and
  avoid reverting unrelated user work.

## Verification

Run after implementation:

```bash
deno fmt
deno task check
deno task test
```

Run relevant E2E tests if navigation, portal forms, login/logout, or upload
flows are touched:

```bash
deno task e2e
```

Manual browser verification should cover:

- Dashboard navigation between list and detail pages.
- Portal navigation and order submission.
- Login, register, and logout.
- File upload and barcode printing/scanning flows if their pages are affected.
- Browser console for CSP or hydration errors.

## Implementation Order

1. Add app wrapper partials and view transitions.
2. Add trailing slash normalization and CSRF origin configuration.
3. Add CSP with current-resource-compatible directives.
4. Add page-level `Head` metadata to core routes.
5. Add or update Fresh-focused tests.
6. Evaluate targeted `f-partial` routes only after the global partial shell is
   stable.
7. Update docs or `.env.example` for new environment variables and deployment
   assumptions.
