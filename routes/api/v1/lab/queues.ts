import { define } from "../../../../utils.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";
import { listLabTasks, listWorkQueues } from "../../../../lib/domain/lab.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user?.permissions, "lab:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const queueCode = ctx.url.searchParams.get("queue") ?? undefined;
    const [queues, tasks] = await Promise.all([
      listWorkQueues(),
      listLabTasks({ queueCode }),
    ]);

    return Response.json({ data: { queues, tasks } });
  },
});
