import { define } from "../../../../utils.ts";
import {
  getSampleById,
  normalizeSampleForReceiving,
  recordCustodyEvent,
  recordQCResult,
  transitionSampleStatus,
  updateSample,
} from "../../../../lib/domain/sample.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "sample:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const sample = await getSampleById(ctx.params.id);
    return Response.json({ data: sample });
  },

  async PATCH(ctx) {
    const body = await ctx.req.json();

    if (body.status === "received") {
      const permissions = ctx.state.user!.permissions;
      if (
        !hasPermission(permissions, "sample:receive") &&
        !hasPermission(permissions, "sample:update")
      ) {
        return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
      }

      const sample = await getSampleById(ctx.params.id);
      const { alreadyReceived } = normalizeSampleForReceiving(sample);
      const updated = await transitionSampleStatus(
        ctx.params.id,
        "received",
        ctx.state.user!.id,
        body.notes,
        { allowSameStatus: true },
      );

      return Response.json({
        data: updated,
        meta: { alreadyReceived },
      });
    }

    if (!hasPermission(ctx.state.user!.permissions, "sample:update")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    if (body.status) {
      const sample = await transitionSampleStatus(
        ctx.params.id,
        body.status,
        ctx.state.user!.id,
        body.notes,
      );
      return Response.json({ data: sample });
    }

    const { status: _, notes: _n, ...fields } = body;
    if (Object.keys(fields).length > 0) {
      const sample = await updateSample(
        ctx.params.id,
        fields,
        ctx.state.user!.id,
      );
      return Response.json({ data: sample });
    }

    return Response.json({
      error: { code: "BAD_REQUEST", message: "No valid update fields" },
    }, { status: 400 });
  },

  async POST(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "sample:update")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const body = await ctx.req.json();

    if (body.action === "custody") {
      await recordCustodyEvent(
        ctx.params.id,
        body.eventType,
        ctx.state.user!.id,
        {
          fromLocationId: body.fromLocationId,
          toLocationId: body.toLocationId,
          notes: body.notes,
        },
      );
      return Response.json({ data: { ok: true } }, { status: 201 });
    }

    if (body.action === "qc") {
      const result = await recordQCResult(ctx.params.id, {
        qcType: body.qcType,
        method: body.method,
        resultValue: body.resultValue,
        resultUnit: body.resultUnit,
        passThreshold: body.passThreshold,
        passFail: body.passFail,
        notes: body.notes,
      }, ctx.state.user!.id);
      return Response.json({ data: result }, { status: 201 });
    }

    return Response.json({
      error: {
        code: "BAD_REQUEST",
        message: "Unknown action. Use 'custody' or 'qc'.",
      },
    }, { status: 400 });
  },
});
