import { page } from "fresh";
import { define } from "../../../utils.ts";
import { queryOne } from "../../../lib/db/query.ts";
import { createPortalSangerOrderWithSamples } from "../../../lib/domain/order.ts";
import SangerReactionTable from "../../../islands/SangerReactionTable.tsx";

function parseOptionalNumber(value: string) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const sampleNamePattern = /^[A-Za-z0-9._-]{1,64}$/;

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const customer = await queryOne<{ id: string; name: string }>`
      SELECT id, name
      FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;

    if (!customer) return ctx.redirect("/portal/profile");
    return page({ error: null, notes: "" });
  },

  async POST(ctx) {
    const user = ctx.state.user!;
    const form = await ctx.req.formData();
    const intent = form.get("intent")?.toString() === "submit"
      ? "submitted"
      : "draft";
    const notes = form.get("notes")?.toString().trim() ?? "";
    const reactionCount = parseInt(
      form.get("reaction_count")?.toString() ?? "0",
    );

    const reactions = Array.from({ length: reactionCount }, (_, i) => ({
      sampleName: form.get(`reaction_sample_name_${i}`)?.toString().trim() ??
        "",
      templateType:
        form.get(`reaction_template_type_${i}`)?.toString().trim() ?? "",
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
        form.get(`reaction_sequencing_requirement_${i}`)?.toString().trim() ??
          "",
      primerType: form.get(`reaction_primer_type_${i}`)?.toString().trim() ??
        "",
      primerName: form.get(`reaction_primer_name_${i}`)?.toString().trim() ??
        "",
      primerSequence:
        form.get(`reaction_primer_sequence_${i}`)?.toString().trim() ||
        undefined,
    })).filter((reaction) => reaction.sampleName || reaction.primerName);

    if (reactions.length === 0) {
      return page({ error: "至少需要填写 1 条测序反应", notes });
    }

    const invalidReactionIndex = reactions.findIndex((reaction) =>
      !sampleNamePattern.test(reaction.sampleName)
    );
    if (invalidReactionIndex >= 0) {
      return page({
        error: `第 ${
          invalidReactionIndex + 1
        } 条反应的样本名称格式不正确，只能包含字母、数字、点、下划线和中划线`,
        notes,
      });
    }

    try {
      const order = await createPortalSangerOrderWithSamples({
        notes: notes || undefined,
        status: intent,
        reactions,
      }, user.id);
      return ctx.redirect(`/portal/my-orders/${order.id}`);
    } catch (err) {
      return page({ error: (err as Error).message, notes });
    }
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { error, notes } = data;

  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">new order</div>
          <h1 class="sams-page-title-gradient">提交订单</h1>
        </div>
      </div>

      {error && (
        <div class="sams-alert sams-alert-error">
          <span>{error}</span>
        </div>
      )}

      <form method="POST">
        <div class="sams-form-card">
          <div class="sams-form-header">
            <span>测序服务</span>
          </div>
          <div class="sams-form-body">
            <div class="sams-grid-3">
              <div class="sams-field">
                <label class="sams-label">服务分类</label>
                <input class="sams-input" value="一代测序" disabled />
              </div>
              <div class="sams-field">
                <label class="sams-label">测序类型</label>
                <input class="sams-input" value="Sanger 测序" disabled />
              </div>
              <div class="sams-field">
                <label class="sams-label">订单备注</label>
                <input
                  name="notes"
                  class="sams-input"
                  value={notes}
                />
              </div>
            </div>
          </div>
        </div>

        <div class="sams-form-card">
          <div class="sams-form-header">
            <span>Sanger 测序反应</span>
          </div>
          <div class="sams-form-body">
            <SangerReactionTable />
          </div>
        </div>

        <div style="display: flex; gap: 0.75rem; align-items: center; margin-top: 1rem;">
          <button
            type="submit"
            name="intent"
            value="draft"
            class="sams-btn sams-btn-secondary"
          >
            保存草稿
          </button>
          <button
            type="submit"
            name="intent"
            value="submit"
            class="sams-btn sams-btn-primary"
          >
            提交订单
          </button>
          <a href="/portal/my-orders" class="sams-btn sams-btn-ghost">
            取消
          </a>
        </div>
      </form>
    </div>
  );
});
