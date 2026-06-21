import { define } from "../../../../utils.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";
import { getPortalServiceByCode } from "../../../../lib/domain/service.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user;
    if (!hasPermission(user?.permissions, "portal:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const service = await getPortalServiceByCode(ctx.params.serviceCode);
    return Response.json({ data: service });
  },
});
