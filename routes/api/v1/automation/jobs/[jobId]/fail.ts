import { define } from "../../../../../../utils.ts";
import { hasPermission } from "../../../../../../lib/auth/rbac.ts";
import { failAutomationJob } from "../../../../../../lib/domain/automation.ts";

export const handler = define.handlers({
  async POST(ctx) {
    if (!hasPermission(ctx.state.user?.permissions, "automation:worker")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const body = await ctx.req.json();
    const job = await failAutomationJob({
      jobId: ctx.params.jobId,
      workerId: String(body.workerId ?? ""),
      errorMessage: String(body.errorMessage ?? ""),
      outputPayload:
        body.outputPayload && typeof body.outputPayload === "object"
          ? body.outputPayload
          : {},
    });

    return Response.json({ data: job });
  },
});
