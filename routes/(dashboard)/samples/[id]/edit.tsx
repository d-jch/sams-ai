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
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            edit sample
          </div>
          <h1 class="text-2xl font-bold">编辑 {sample.sampleCode}</h1>
          <p class="text-sm text-base-content/60">更新样本信息和物理属性</p>
        </div>
      </div>

      {error && (
        <div class="alert alert-error" style="margin-bottom: 1rem;">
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

      <form method="POST" f-client-nav={false} style="max-width: 48rem;">
        {/* Basic info */}
        <div
          class="card bg-base-100 border border-base-300"
          style="margin-bottom: 1.5rem;"
        >
          <div class="p-4 border-b border-base-300 font-semibold">
            <span style="font-weight: 600; font-size: 0.9rem;">基本信息</span>
          </div>
          <div
            class="p-4"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">样本类型</span>
                </label>
                <select name="sampleTypeId" class="select select-bordered">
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
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">样本名称</span>
                </label>
                <input
                  name="sampleName"
                  class="input input-bordered w-full"
                  value={sample.sampleName ?? ""}
                />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">物种</span>
                </label>
                <input
                  name="organism"
                  class="input input-bordered w-full"
                  value={sample.organism ?? ""}
                  placeholder="如: Homo sapiens"
                />
              </div>
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">采集日期</span>
                </label>
                <input
                  name="collectionDate"
                  type="date"
                  class="input input-bordered w-full"
                  value={sample.collectionDate ?? ""}
                />
              </div>
            </div>

            <div class="fieldset">
              <label class="label">
                <span class="label-text">采集地点</span>
              </label>
              <input
                name="collectionSite"
                class="input input-bordered w-full"
                value={sample.collectionSite ?? ""}
              />
            </div>
          </div>
        </div>

        {/* Physical properties */}
        <div
          class="card bg-base-100 border border-base-300"
          style="margin-bottom: 1.5rem;"
        >
          <div class="p-4 border-b border-base-300 font-semibold">
            <span style="font-weight: 600; font-size: 0.9rem;">物理属性</span>
          </div>
          <div
            class="p-4"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">体积 (μL)</span>
                </label>
                <input
                  name="volumeUl"
                  type="number"
                  step="0.01"
                  class="input input-bordered w-full"
                  value={sample.volumeUl ?? ""}
                />
              </div>
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">浓度 (ng/μL)</span>
                </label>
                <input
                  name="concentrationNgUl"
                  type="number"
                  step="0.01"
                  class="input input-bordered w-full"
                  value={sample.concentrationNgUl ?? ""}
                />
              </div>
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">质量 (ng)</span>
                </label>
                <input
                  name="massNg"
                  type="number"
                  step="0.01"
                  class="input input-bordered w-full"
                  value={sample.massNg ?? ""}
                />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">A260/280</span>
                </label>
                <input
                  name="a260_280"
                  type="number"
                  step="0.01"
                  class="input input-bordered w-full"
                  value={sample.a260_280 ?? ""}
                />
              </div>
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">A260/230</span>
                </label>
                <input
                  name="a260_230"
                  type="number"
                  step="0.01"
                  class="input input-bordered w-full"
                  value={sample.a260_230 ?? ""}
                />
              </div>
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">RIN</span>
                </label>
                <input
                  name="rinScore"
                  type="number"
                  step="0.1"
                  class="input input-bordered w-full"
                  value={sample.rinScore ?? ""}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Storage */}
        <div
          class="card bg-base-100 border border-base-300"
          style="margin-bottom: 1.5rem;"
        >
          <div class="p-4 border-b border-base-300 font-semibold">
            <span style="font-weight: 600; font-size: 0.9rem;">存储信息</span>
          </div>
          <div
            class="p-4"
            style="display: flex; flex-direction: column; gap: 1rem;"
          >
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">存储位置</span>
                </label>
                <select name="storageLocationId" class="select select-bordered">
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
              <div class="fieldset">
                <label class="label">
                  <span class="label-text">存储条件</span>
                </label>
                <input
                  name="storageCondition"
                  class="input input-bordered w-full"
                  value={sample.storageCondition ?? ""}
                  placeholder="如: -80°C, -20°C, 4°C"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="divider" />

        <div style="display: flex; gap: 0.75rem;">
          <button type="submit" class="btn btn-primary">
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
          <a href={`/samples/${sample.id}`} class="btn btn-ghost">
            取消
          </a>
        </div>
      </form>
    </div>
  );
});
