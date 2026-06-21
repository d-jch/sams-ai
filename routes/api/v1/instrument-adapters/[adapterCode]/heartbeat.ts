import { define } from "../../../../../utils.ts";
import { hasPermission } from "../../../../../lib/auth/rbac.ts";
import { recordAdapterHeartbeat } from "../../../../../lib/domain/automation.ts";

export const handler = define.handlers({
  async POST(ctx) {
    if (!hasPermission(ctx.state.user?.permissions, "equipment:update")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const adapter = await recordAdapterHeartbeat(ctx.params.adapterCode);
    return Response.json({ data: adapter });
  },
});
