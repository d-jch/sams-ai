import { page } from "fresh";
import { define } from "../../../../utils.ts";
import { query } from "../../../../lib/db/query.ts";
import { getSampleById, updateSample } from "../../../../lib/domain/sample.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const [sample, sampleTypes, locations] = await Promise.all([
      getSampleById(ctx.params.id),
      query<{ id: number; name: string; category: string }>`
        SELECT id, name, category FROM sample_types ORDER BY category, name
      `,
      query<{ id: string; location_code: string; name: string }>`
        SELECT id, location_code, name FROM storage_locations ORDER BY location_code
      `,
    ]);
    return page({ sample, sampleTypes, locations, error: null });
  },

  async POST(ctx) {
    const form = await ctx.req.formData();
    const body: Record<string, unknown> = {};

    const sampleName = form.get("sampleName")?.toString();
    body.sampleName = sampleName ?? "";

    const sampleTypeId = form.get("sampleTypeId")?.toString();
    if (sampleTypeId) body.sampleTypeId = parseInt(sampleTypeId);

    body.organism = form.get("organism")?.toString() ?? "";
    body.collectionDate = form.get("collectionDate")?.toString() ?? "";
    body.collectionSite = form.get("collectionSite")?.toString() ?? "";

    const volumeUl = form.get("volumeUl")?.toString();
    if (volumeUl) body.volumeUl = parseFloat(volumeUl);

    const concentrationNgUl = form.get("concentrationNgUl")?.toString();
    if (concentrationNgUl) {
      body.concentrationNgUl = parseFloat(concentrationNgUl);
    }

    const massNg = form.get("massNg")?.toString();
    if (massNg) body.massNg = parseFloat(massNg);

    const a260_280 = form.get("a260_280")?.toString();
    if (a260_280) body.a260_280 = parseFloat(a260_280);

    const a260_230 = form.get("a260_230")?.toString();
    if (a260_230) body.a260_230 = parseFloat(a260_230);

    const rinScore = form.get("rinScore")?.toString();
    if (rinScore) body.rinScore = parseFloat(rinScore);

    body.storageLocationId = form.get("storageLocationId")?.toString() ?? "";
    body.storageCondition = form.get("storageCondition")?.toString() ?? "";

    try {
      // deno-lint-ignore no-explicit-any
      await updateSample(ctx.params.id, body as any, ctx.state.user!.id);
      return ctx.redirect(`/samples/${ctx.params.id}`, 303);
    } catch (err) {
      const [sample, sampleTypes, locations] = await Promise.all([
        getSampleById(ctx.params.id),
        query<{ id: number; name: string; category: string }>`
          SELECT id, name, category FROM sample_types ORDER BY category, name
        `,
        query<{ id: string; location_code: string; name: string }>`
          SELECT id, location_code, name FROM storage_locations ORDER BY location_code
        `,
      ]);
      return page({
        sample,
        sampleTypes,
        locations,
        error: (err as Error).message,
      });
    }
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { sample, sampleTypes, locations, error } = data;

  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">edit sample</div>
          <h1 class="sams-page-title">编辑 {sample.sampleCode}</h1>
          <p class="sams-page-subtitle">更新样本信息和物理属性</p>
        </div>
      </div>

      {error && (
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
          <span>{error}</span>
        </div>
      )}

      <form method="POST" style="max-width: 48rem;">
        {/* Basic info */}
        <div class="sams-card" style="margin-bottom: 1.5rem;">
          <div class="sams-card-header">
            <span style="font-weight: 600; font-size: 0.9rem;">基本信息</span>
          </div>
          <div
            class="sams-card-body"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">样本类型</label>
                <select name="sampleTypeId" class="sams-select">
                  {sampleTypes.map((t) => (
                    <option
                      key={t.id}
                      value={t.id}
                      selected={t.id === sample.sampleTypeId}
                    >
                      {t.name} ({t.category})
                    </option>
                  ))}
                </select>
              </div>
              <div class="sams-field">
                <label class="sams-label">样本名称</label>
                <input
                  name="sampleName"
                  class="sams-input"
                  value={sample.sampleName ?? ""}
                />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">物种</label>
                <input
                  name="organism"
                  class="sams-input"
                  value={sample.organism ?? ""}
                  placeholder="如: Homo sapiens"
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">采集日期</label>
                <input
                  name="collectionDate"
                  type="date"
                  class="sams-input"
                  value={sample.collectionDate ?? ""}
                />
              </div>
            </div>

            <div class="sams-field">
              <label class="sams-label">采集地点</label>
              <input
                name="collectionSite"
                class="sams-input"
                value={sample.collectionSite ?? ""}
              />
            </div>
          </div>
        </div>

        {/* Physical properties */}
        <div class="sams-card" style="margin-bottom: 1.5rem;">
          <div class="sams-card-header">
            <span style="font-weight: 600; font-size: 0.9rem;">物理属性</span>
          </div>
          <div
            class="sams-card-body"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">体积 (μL)</label>
                <input
                  name="volumeUl"
                  type="number"
                  step="0.01"
                  class="sams-input"
                  value={sample.volumeUl ?? ""}
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">浓度 (ng/μL)</label>
                <input
                  name="concentrationNgUl"
                  type="number"
                  step="0.01"
                  class="sams-input"
                  value={sample.concentrationNgUl ?? ""}
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">质量 (ng)</label>
                <input
                  name="massNg"
                  type="number"
                  step="0.01"
                  class="sams-input"
                  value={sample.massNg ?? ""}
                />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">A260/280</label>
                <input
                  name="a260_280"
                  type="number"
                  step="0.01"
                  class="sams-input"
                  value={sample.a260_280 ?? ""}
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">A260/230</label>
                <input
                  name="a260_230"
                  type="number"
                  step="0.01"
                  class="sams-input"
                  value={sample.a260_230 ?? ""}
                />
              </div>
              <div class="sams-field">
                <label class="sams-label">RIN</label>
                <input
                  name="rinScore"
                  type="number"
                  step="0.1"
                  class="sams-input"
                  value={sample.rinScore ?? ""}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Storage */}
        <div class="sams-card" style="margin-bottom: 1.5rem;">
          <div class="sams-card-header">
            <span style="font-weight: 600; font-size: 0.9rem;">存储信息</span>
          </div>
          <div
            class="sams-card-body"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="sams-field">
                <label class="sams-label">存储位置</label>
                <select name="storageLocationId" class="sams-select">
                  <option value="">未分配</option>
                  {locations.map((l) => (
                    <option
                      key={l.id}
                      value={l.id}
                      selected={l.id === sample.storageLocationId}
                    >
                      {l.location_code} — {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div class="sams-field">
                <label class="sams-label">存储条件</label>
                <input
                  name="storageCondition"
                  class="sams-input"
                  value={sample.storageCondition ?? ""}
                  placeholder="如: -80°C, -20°C, 4°C"
                />
              </div>
            </div>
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
            保存更改
          </button>
          <a href={`/samples/${sample.id}`} class="sams-btn sams-btn-ghost">
            取消
          </a>
        </div>
      </form>
    </div>
  );
});
