import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../utils.ts";
import { queryOne } from "../../../lib/db/query.ts";
import {
  createPortalSangerOrderWithSamples,
  updatePortalDraftOrder,
} from "../../../lib/domain/order.ts";
import {
  filterActiveSangerReactions,
  SANGER_SAMPLE_NAME_REGEX,
  type SangerReactionInput,
} from "../../../lib/sanger_reactions.ts";
import SangerReactionTable from "../../../islands/SangerReactionTable.tsx";

function parseOptionalNumber(value: string) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

type ReactionInput = SangerReactionInput<number | undefined>;

function parseReactions(form: FormData): ReactionInput[] {
  const count = parseInt(form.get("reaction_count")?.toString() ?? "0");
  return filterActiveSangerReactions(Array.from({ length: count }, (_, i) => ({
    sampleName: form.get(`reaction_sample_name_${i}`)?.toString().trim() ?? "",
    templateType: form.get(`reaction_template_type_${i}`)?.toString().trim() ??
      "",
    resistance: form.get(`reaction_resistance_${i}`)?.toString().trim() ||
      undefined,
    vectorName: form.get(`reaction_vector_name_${i}`)?.toString().trim() ||
      undefined,
    insertLengthBp: parseOptionalNumber(
      form.get(`reaction_insert_length_bp_${i}`)?.toString().trim() ?? "",
    ),
    sampleNotes: form.get(`reaction_sample_notes_${i}`)?.toString().trim() ||
      undefined,
    sequencingRequirement:
      form.get(`reaction_sequencing_requirement_${i}`)?.toString().trim() ?? "",
    primerType: form.get(`reaction_primer_type_${i}`)?.toString().trim() ?? "",
    primerName: form.get(`reaction_primer_name_${i}`)?.toString().trim() ?? "",
    primerSequence:
      form.get(`reaction_primer_sequence_${i}`)?.toString().trim() || undefined,
  })));
}

function validateReactions(
  reactions: ReactionInput[],
  strict: boolean,
): string | null {
  for (let i = 0; i < reactions.length; i++) {
    const r = reactions[i];
    const num = i + 1;
    if (r.sampleName && !SANGER_SAMPLE_NAME_REGEX.test(r.sampleName)) {
      return `第 ${num} 行：样品名称格式不正确，只能包含字母、数字、点、下划线和中划线`;
    }
    if (strict) {
      if (!r.sampleName) return `第 ${num} 行：样品名称不能为空`;
      if (!r.templateType) return `第 ${num} 行：请选择样品类型`;
      if (!r.sequencingRequirement) return `第 ${num} 行：请选择测序要求`;
      if (!r.primerType) return `第 ${num} 行：请选择引物类型`;
      if (!r.primerName) return `第 ${num} 行：引物名称不能为空`;
    }
  }
  return null;
}

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const orderId = ctx.url.searchParams.get("order_id")?.trim();
    const customer = await queryOne<{ id: string; name: string }>`
      SELECT id, name
      FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;

    if (!customer) return ctx.redirect("/portal/profile");
    if (!orderId) {
      return page({
        draftOrderId: "",
        error: null,
        initialReactions: null,
        notes: "",
      });
    }

    const draftOrder = await queryOne<{
      id: string;
      notes: string | null;
      sequencing_config: {
        reactions?: ReactionInput[];
      } | null;
    }>`
      SELECT o.id, o.notes, oi.sequencing_config
      FROM orders o
      LEFT JOIN order_items oi
        ON oi.order_id = o.id AND oi.service_type = 'sanger'
      WHERE o.id = ${orderId}
        AND o.customer_id = ${customer.id}
        AND o.status = 'draft'
        AND o.deleted_at IS NULL
      ORDER BY oi.line_number
      LIMIT 1
    `;
    if (!draftOrder) return ctx.redirect("/portal/my-orders");

    return page({
      draftOrderId: draftOrder.id,
      error: null,
      initialReactions: draftOrder.sequencing_config?.reactions ?? null,
      notes: draftOrder.notes ?? "",
    });
  },

  async POST(ctx) {
    const user = ctx.state.user!;
    const form = await ctx.req.formData();
    const intent = form.get("intent")?.toString() === "submit"
      ? "submitted"
      : "draft";
    const isAjax = ctx.req.headers.get("Accept") === "application/json";
    const notes = form.get("notes")?.toString().trim() ?? "";
    const draftOrderId = form.get("draft_order_id")?.toString().trim() || null;
    const reactions = parseReactions(form);

    if (reactions.length === 0) {
      const error = "至少需要填写 1 条测序反应";
      if (isAjax) return Response.json({ error }, { status: 400 });
      return page({
        draftOrderId: draftOrderId ?? "",
        error,
        initialReactions: reactions,
        notes,
      });
    }

    const strict = intent === "submitted";
    const validationError = validateReactions(reactions, strict);
    if (validationError) {
      if (isAjax) {
        return Response.json({ error: validationError }, { status: 400 });
      }
      return page({
        draftOrderId: draftOrderId ?? "",
        error: validationError,
        initialReactions: reactions,
        notes,
      });
    }

    try {
      const input = { notes: notes || undefined, status: intent, reactions };
      const order = draftOrderId
        ? await updatePortalDraftOrder(draftOrderId, input, user.id)
        : await createPortalSangerOrderWithSamples(input, user.id);

      if (isAjax) {
        return Response.json({ orderId: order.id });
      }
      return ctx.redirect(`/portal/my-orders/${order.id}`, 303);
    } catch (err) {
      const error = (err as Error).message;
      if (isAjax) return Response.json({ error }, { status: 500 });
      return page({
        draftOrderId: draftOrderId ?? "",
        error,
        initialReactions: reactions,
        notes,
      });
    }
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { draftOrderId, error, initialReactions, notes } = data;

  return (
    <div>
      <Head>
        <title>{draftOrderId ? "编辑订单" : "提交订单"} - SAMS</title>
      </Head>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            new order
          </div>
          <h1 class="text-2xl font-bold gradient-title">提交订单</h1>
        </div>
      </div>

      {error && (
        <div class="alert alert-error">
          <span>{error}</span>
        </div>
      )}

      <form method="POST" f-client-nav={false}>
        <input
          type="hidden"
          name="draft_order_id"
          id="draft_order_id"
          value={draftOrderId}
        />
        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold">
            <span>测序服务</span>
          </div>
          <div class="p-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">服务分类</span>
                </label>
                <input
                  class="input input-bordered w-full"
                  value="一代测序"
                  disabled
                />
              </fieldset>
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">测序类型</span>
                </label>
                <input
                  class="input input-bordered w-full"
                  value="Sanger 测序"
                  disabled
                />
              </fieldset>
              <fieldset class="fieldset">
                <label class="label">
                  <span class="label-text">订单备注</span>
                </label>
                <input
                  name="notes"
                  class="input input-bordered w-full"
                  value={notes}
                />
              </fieldset>
            </div>
          </div>
        </div>

        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold">
            <span>Sanger 测序反应</span>
          </div>
          <div class="p-4">
            <SangerReactionTable initialRows={initialReactions ?? undefined} />
          </div>
        </div>

        <div style="display: flex; gap: 0.75rem; align-items: center; margin-top: 1rem;">
          <button
            type="button"
            id="save-draft-btn"
            class="btn btn-secondary"
          >
            保存草稿
          </button>
          <button
            type="submit"
            name="intent"
            value="submit"
            class="btn btn-primary"
          >
            提交订单
          </button>
          <a href="/portal/my-orders" class="btn btn-ghost">
            取消
          </a>
        </div>
      </form>
    </div>
  );
});
