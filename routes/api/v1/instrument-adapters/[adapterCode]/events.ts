import { define } from "../../../../../utils.ts";
import { hasPermission } from "../../../../../lib/auth/rbac.ts";
import { recordInstrumentEvent } from "../../../../../lib/domain/automation.ts";

export const handler = define.handlers({
  async POST(ctx) {
    if (!hasPermission(ctx.state.user?.permissions, "equipment:update")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const body = await ctx.req.json();
    const result = await recordInstrumentEvent({
      adapterCode: ctx.params.adapterCode,
      adapterEventId: String(body.adapterEventId ?? ""),
      eventType: String(body.eventType ?? ""),
      eventTime: body.eventTime ? String(body.eventTime) : undefined,
      instrumentRunId: body.instrumentRunId
        ? String(body.instrumentRunId)
        : null,
      payload: body.payload && typeof body.payload === "object"
        ? body.payload
        : {},
      signatureValid: body.signatureValid === undefined
        ? true
        : Boolean(body.signatureValid),
      processingStatus: body.processingStatus,
    });

    return Response.json({ data: result });
  },
});
