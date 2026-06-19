import { page } from "fresh";
import { define } from "../../../utils.ts";
import { query } from "../../../lib/db/query.ts";
import { createSample } from "../../../lib/domain/sample.ts";

export const handler = define.handlers({
  async GET(_ctx) {
    const [customers, sampleTypes] = await Promise.all([
      query<{ id: string; name: string; customer_code: string }>`
        SELECT id, name, customer_code FROM customers WHERE is_active = true AND deleted_at IS NULL ORDER BY name
      `,
      query<{ id: number; name: string; category: string }>`
        SELECT id, name, category FROM sample_types ORDER BY category, name
      `,
    ]);
    return page({ customers, sampleTypes, error: null });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    const body = {
      sampleTypeId: parseInt(form.get("sampleTypeId")?.toString() ?? "0"),
      sampleName: form.get("sampleName")?.toString() || undefined,
      organism: form.get("organism")?.toString() || undefined,
      customerId: form.get("customerId")?.toString() ?? "",
      collectionDate: form.get("collectionDate")?.toString() || undefined,
      collectionSite: form.get("collectionSite")?.toString() || undefined,
      volumeUl: form.get("volumeUl")
        ? parseFloat(form.get("volumeUl")!.toString())
        : undefined,
      concentrationNgUl: form.get("concentrationNgUl")
        ? parseFloat(form.get("concentrationNgUl")!.toString())
        : undefined,
    };

    try {
      const sample = await createSample(body, ctx.state.user!.id);
      return ctx.redirect(`/samples/${sample.id}`, 303);
    } catch (err) {
      const [customers, sampleTypes] = await Promise.all([
        query<{ id: string; name: string; customer_code: string }>`
          SELECT id, name, customer_code FROM customers WHERE is_active = true AND deleted_at IS NULL ORDER BY name
        `,
        query<{ id: number; name: string; category: string }>`
          SELECT id, name, category FROM sample_types ORDER BY category, name
        `,
      ]);
      return page({ customers, sampleTypes, error: (err as Error).message });
    }
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">new sample</div>
          <h1 class="sams-page-title-gradient">新建样本</h1>
          <p class="sams-page-subtitle">注册新的测序样本</p>
        </div>
      </div>

      {data.error && (
        <div class="sams-alert sams-alert-error" style="margin-bottom: 1rem;">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            style="flex-shrink: 0;"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
          <span>{data.error}</span>
        </div>
      )}

      <form method="POST" style="max-width: 40rem;">
        <div class="sams-card">
          <div
            class="sams-card-body"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">客户 *</label>
                <select name="customerId" required class="sams-select">
                  <option value="">选择客户</option>
                  {data.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.customer_code})
                    </option>
                  ))}
                </select>
              </div>
              <div class="sams-field">
                <label class="sams-label">样本类型 *</label>
                <select name="sampleTypeId" required class="sams-select">
                  <option value="">选择类型</option>
                  {data.sampleTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.category})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">样本名称</label>
                <input
                  name="sampleName"
                  class="sams-input"
                  placeholder="可选"
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">物种</label>
                <input
                  name="organism"
                  class="sams-input"
                  placeholder="如: Homo sapiens"
                />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">采集日期</label>
                <input name="collectionDate" type="date" class="sams-input" />
              </div>
              <div class="sams-field">
                <label class="sams-label">采集地点</label>
                <input name="collectionSite" class="sams-input" />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">体积 (μL)</label>
                <input
                  name="volumeUl"
                  type="number"
                  step="0.01"
                  class="sams-input"
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">浓度 (ng/μL)</label>
                <input
                  name="concentrationNgUl"
                  type="number"
                  step="0.01"
                  class="sams-input"
                />
              </div>
            </div>

            <div class="sams-divider" />

            <div style="display: flex; gap: 0.75rem;">
              <button type="submit" class="sams-btn sams-btn-primary">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                创建样本
              </button>
              <a href="/samples" class="sams-btn sams-btn-ghost">取消</a>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
});
