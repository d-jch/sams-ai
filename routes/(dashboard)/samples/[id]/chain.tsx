import { page } from "fresh";
import { define } from "../../../../utils.ts";
import {
  getCustodyChain,
  getSampleById,
} from "../../../../lib/domain/sample.ts";
import { StatusBadge } from "../../../../components/StatusBadge.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const [sample, custody] = await Promise.all([
      getSampleById(ctx.params.id),
      getCustodyChain(ctx.params.id),
    ]);
    return page({ sample, custody });
  },
});

const EVENT_LABELS: Record<string, string> = {
  created: "创建",
  received: "接收",
  registered: "登记",
  moved: "移位",
  transferred: "转交",
  aliquoted: "分装",
  prepared: "建库",
  sequenced: "测序",
  analyzed: "分析",
  completed: "完成",
  stored: "入库",
  retrieved: "取出",
  disposed: "处置",
  returned: "退回",
  qc_pass: "QC通过",
  qc_fail: "QC失败",
};

export default define.page<typeof handler>(({ data }) => {
  const { sample, custody } = data;

  return (
    <div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            custody chain
          </div>
          <h1 class="text-2xl font-bold">流转链 — {sample.sampleCode}</h1>
          <p class="text-sm text-base-content/60">
            条码: <span class="font-mono">{sample.barcode}</span>
            {" · "}
            当前状态: <StatusBadge status={sample.status} size="sm" />
          </p>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <a href={`/samples/${sample.id}`} class="btn btn-ghost">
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
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            返回详情
          </a>
        </div>
      </div>

      <div class="card bg-base-100 border border-base-300">
        <div class="p-4 border-b border-base-300 font-semibold">
          <span style="font-weight: 600; font-size: 0.9rem;">流转时间线</span>
          <span style="font-size: 0.78rem; color: var(--muted);">
            {custody.length} 条记录
          </span>
        </div>
        <div class="p-4">
          {custody.length === 0
            ? (
              <div
                class="flex flex-col items-center gap-2 py-8 text-base-content/40"
                style="padding: 3rem;"
              >
                <svg
                  width="40"
                  height="40"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  style="color: var(--muted); margin-bottom: 0.75rem;"
                >
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
                <div style="font-size: 0.9rem; color: var(--muted);">
                  暂无流转记录
                </div>
                <div style="font-size: 0.78rem; color: var(--muted); margin-top: 0.25rem;">
                  样本首次状态变更后将自动生成流转记录
                </div>
              </div>
            )
            : (
              <div style="position: relative; padding-left: 2rem;">
                {/* Timeline line */}
                <div style="position: absolute; left: 7px; top: 0; bottom: 0; width: 2px; background: linear-gradient(to bottom, var(--accent), var(--border));" />

                {custody.map((event, idx) => {
                  const isFirst = idx === 0;
                  const isLast = idx === custody.length - 1;
                  const label = EVENT_LABELS[event.eventType] ??
                    event.eventType;

                  return (
                    <div
                      key={event.id}
                      style={`position: relative; padding-bottom: ${
                        isLast ? 0 : "1.5rem"
                      };`}
                    >
                      {/* Timeline dot */}
                      <div
                        style={`position: absolute; left: -2rem; top: 0.15rem; width: 16px; height: 16px; border-radius: 50%; border: 2px solid ${
                          isFirst ? "var(--accent)" : "var(--border)"
                        }; background: ${
                          isFirst ? "var(--accent)" : "var(--surface)"
                        }; z-index: 1;`}
                      />

                      <div style="background: var(--surface); border: 1px solid var(--border); border-radius: 0.5rem; padding: 0.875rem 1rem;">
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.375rem;">
                          <span
                            style={`font-weight: 600; font-size: 0.85rem; color: ${
                              isFirst ? "var(--accent)" : "var(--text)"
                            };`}
                          >
                            {label}
                          </span>
                          <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; color: var(--muted);">
                            {new Date(event.performedAt).toLocaleString(
                              "zh-CN",
                            )}
                          </span>
                        </div>

                        <div style="display: flex; gap: 1.5rem; font-size: 0.8rem; color: var(--muted);">
                          {event.fromLocationId && (
                            <span>
                              来源:{" "}
                              <span style="color: var(--text); font-family: 'JetBrains Mono', monospace;">
                                {event.fromLocationId}
                              </span>
                            </span>
                          )}
                          {event.toLocationId && (
                            <span>
                              目标:{" "}
                              <span style="color: var(--text); font-family: 'JetBrains Mono', monospace;">
                                {event.toLocationId}
                              </span>
                            </span>
                          )}
                          {event.performedBy && (
                            <span>
                              操作人:{" "}
                              <span style="color: var(--text); font-family: 'JetBrains Mono', monospace;">
                                {event.performedBy.slice(0, 8)}
                              </span>
                            </span>
                          )}
                        </div>

                        {event.notes && (
                          <div style="margin-top: 0.5rem; font-size: 0.8rem; color: var(--muted); padding: 0.5rem; background: var(--bg); border-radius: 0.375rem; border-left: 3px solid var(--accent);">
                            {event.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </div>
      </div>
    </div>
  );
});
