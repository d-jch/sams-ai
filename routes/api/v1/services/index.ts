import { define } from "../../../../utils.ts";
import { listPortalServices } from "../../../../lib/domain/service.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user;
    if (!hasPermission(user?.permissions, "portal:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const url = ctx.url;
    const services = await listPortalServices({
      generation: url.searchParams.get("generation") ?? undefined,
      categoryCode: url.searchParams.get("category") ?? undefined,
    });

    return Response.json({ data: services });
  },
});
