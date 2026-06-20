import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../../utils.ts";
import {
  getCustodyChain,
  getSampleById,
} from "../../../../lib/domain/sample.ts";
import { StatusBadge } from "../../../../components/StatusBadge.tsx";
import BarcodePrint from "../../../../islands/BarcodePrint.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const [sample, custody] = await Promise.all([
      getSampleById(ctx.params.id),
      getCustodyChain(ctx.params.id),
    ]);
    return page({ sample, custody });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { sample, custody } = data;

  return (
    <div>
      <Head>
        <title>{sample.sampleCode} - SAMS</title>
      </Head>
      {/* Page header */}
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            sample detail
          </div>
          <h1 class="text-2xl font-bold">{sample.sampleCode}</h1>
          <p class="text-sm text-base-content/60">
            条码: <span class="font-mono">{sample.barcode}</span>
          </p>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <BarcodePrint
            items={[{
              barcode: sample.barcode,
              sampleCode: sample.sampleCode,
              sampleName: sample.sampleName,
            }]}
            buttonLabel="打印标签"
          />
          <a
            href={`/samples/${sample.id}/chain`}
            class="btn btn-ghost"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            流转链
          </a>
          <a
            href={`/samples/${sample.id}/edit`}
            class="btn btn-primary"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            编辑
          </a>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 1.5rem;">
        {/* Left column */}
        <div style="display: flex; flex-direction: column; gap: 1.5rem;">
          {/* Basic info */}
          <div class="card bg-base-100 border border-base-300">
            <div class="p-4 border-b border-base-300 font-semibold">
              <span style="font-weight: 600; font-size: 0.9rem;">基本信息</span>
            </div>
            <div class="p-4">
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">状态</span>
                <span class="text-sm font-medium">
                  <StatusBadge status={sample.status} size="md" />
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">类型</span>
                <span class="text-sm font-medium">
                  {sample.sampleType?.name ?? "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">名称</span>
                <span class="text-sm font-medium">
                  {sample.sampleName ?? "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">物种</span>
                <span class="text-sm font-medium">
                  {sample.organism ?? "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">客户</span>
                <span class="text-sm font-medium">
                  {sample.customer?.name ?? "—"}
                  {sample.customer?.contactName && (
                    <span style="color: var(--muted);">
                      · {sample.customer.contactName}
                    </span>
                  )}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">订单</span>
                <span class="text-sm font-medium">{sample.orderId ?? "—"}</span>
              </div>
            </div>
          </div>

          {/* Physical properties */}
          <div class="card bg-base-100 border border-base-300">
            <div class="p-4 border-b border-base-300 font-semibold">
              <span style="font-weight: 600; font-size: 0.9rem;">物理属性</span>
            </div>
            <div class="p-4">
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">体积</span>
                <span class="text-sm font-medium">
                  {sample.volumeUl ? `${sample.volumeUl} μL` : "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">浓度</span>
                <span class="text-sm font-medium">
                  {sample.concentrationNgUl
                    ? `${sample.concentrationNgUl} ng/μL`
                    : "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">质量</span>
                <span class="text-sm font-medium">
                  {sample.massNg ? `${sample.massNg} ng` : "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">A260/280</span>
                <span class="text-sm font-medium">
                  {sample.a260_280 ?? "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">A260/230</span>
                <span class="text-sm font-medium">
                  {sample.a260_230 ?? "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">RIN</span>
                <span class="text-sm font-medium">
                  {sample.rinScore ?? "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Custody chain */}
          <div class="card bg-base-100 border border-base-300">
            <div class="p-4 border-b border-base-300 font-semibold">
              <span style="font-weight: 600; font-size: 0.9rem;">流转记录</span>
            </div>
            <div class="p-4">
              {custody.length === 0
                ? (
                  <div
                    class="flex flex-col items-center gap-2 py-8 text-base-content/40"
                    style="padding: 1.5rem;"
                  >
                    <span>暂无流转记录</span>
                  </div>
                )
                : (
                  <div style="display: flex; flex-direction: column; gap: 0.75rem;">
                    {custody.map((event) => (
                      <div
                        key={event.id}
                        style="display: flex; align-items: flex-start; gap: 0.75rem; font-size: 0.85rem;"
                      >
                        <div style="width: 8px; height: 8px; border-radius: 50%; background: var(--accent); margin-top: 0.35rem; flex-shrink: 0;" />
                        <div>
                          <div style="color: var(--text);">
                            {event.eventType}
                          </div>
                          <div style="font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; color: var(--muted); margin-top: 0.15rem;">
                            {new Date(event.performedAt).toLocaleString(
                              "zh-CN",
                            )}
                          </div>
                          {event.notes && (
                            <div style="font-size: 0.78rem; color: var(--muted); margin-top: 0.2rem;">
                              {event.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div style="display: flex; flex-direction: column; gap: 1.5rem;">
          {/* Storage info */}
          <div class="card bg-base-100 border border-base-300">
            <div class="p-4 border-b border-base-300 font-semibold">
              <span style="font-weight: 600; font-size: 0.9rem;">存储信息</span>
            </div>
            <div class="p-4">
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">位置</span>
                <span class="text-sm font-medium">
                  {sample.storageLocation?.locationCode ?? "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">条件</span>
                <span class="text-sm font-medium">
                  {sample.storageCondition ?? "—"}
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">存储日期</span>
                <span class="text-sm font-medium">
                  {sample.storageDate
                    ? new Date(sample.storageDate).toLocaleDateString("zh-CN")
                    : "—"}
                </span>
              </div>
            </div>
          </div>

          {/* QC status */}
          <div class="card bg-base-100 border border-base-300">
            <div class="p-4 border-b border-base-300 font-semibold">
              <span style="font-weight: 600; font-size: 0.9rem;">QC状态</span>
            </div>
            <div class="p-4">
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">状态</span>
                <span class="text-sm font-medium">
                  <StatusBadge status={sample.qcStatus} />
                </span>
              </div>
              <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                <span class="text-sm text-base-content/60">日期</span>
                <span class="text-sm font-medium">
                  {sample.qcDate
                    ? new Date(sample.qcDate).toLocaleDateString("zh-CN")
                    : "—"}
                </span>
              </div>
              {sample.qcNotes && (
                <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
                  <span class="text-sm text-base-content/60">备注</span>
                  <span class="text-sm font-medium">{sample.qcNotes}</span>
                </div>
              )}
            </div>
          </div>

          {/* Metadata */}
          <div class="card bg-base-100 border border-base-300">
            <div class="p-4 border-b border-base-300 font-semibold">
              <span style="font-weight: 600; font-size: 0.9rem;">元数据</span>
            </div>
            <div class="p-4">
              <pre style="font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; color: var(--muted); background: var(--surface); border: 1px solid var(--border); border-radius: 0.375rem; padding: 0.75rem; overflow: auto; max-height: 160px; margin: 0;">
                {JSON.stringify(sample.metadata, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
