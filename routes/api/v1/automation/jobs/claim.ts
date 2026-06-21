import { define } from "../../../../../utils.ts";
import { hasPermission } from "../../../../../lib/auth/rbac.ts";
import { claimNextAutomationJob } from "../../../../../lib/domain/automation.ts";

export const handler = define.handlers({
  async POST(ctx) {
    if (!hasPermission(ctx.state.user?.permissions, "automation:worker")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const body = await ctx.req.json();
    const job = await claimNextAutomationJob({
      workerId: String(body.workerId ?? ""),
      jobTypes: Array.isArray(body.jobTypes)
        ? body.jobTypes.map((jobType) => String(jobType))
        : undefined,
      lockTimeoutMinutes: body.lockTimeoutMinutes === undefined
        ? undefined
        : Number(body.lockTimeoutMinutes),
    });

    return Response.json({ data: job });
  },
});
