import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../utils.ts";
import { listSamples } from "../../../lib/domain/sample.ts";
import { StatusBadge } from "../../../components/StatusBadge.tsx";
import { Pagination } from "../../../components/Pagination.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const url = ctx.url;
    const p = parseInt(url.searchParams.get("page") ?? "1");
    const q = url.searchParams.get("q") ?? "";
    const status = url.searchParams.get("status") ?? "";

    const result = await listSamples({
      page: p,
      limit: 20,
      q: q || undefined,
      status: status || undefined,
    });

    return page({ ...result, q, status });
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div>
      <Head>
        <title>样本管理 - SAMS</title>
      </Head>
      {/* Page header */}
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            sample management
          </div>
          <h1 class="text-2xl font-bold gradient-title">样本管理</h1>
          <p class="text-sm text-base-content/60">管理测序样本全生命周期</p>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <a href="/samples/receive" class="btn btn-ghost">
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
              <path d="M3 7V5a2 2 0 0 1 2-2h2" />
              <path d="M17 3h2a2 2 0 0 1 2 2v2" />
              <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
              <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
              <line x1="7" y1="12" x2="17" y2="12" />
            </svg>
            批量接收
          </a>
          <a href="/samples/new" class="btn btn-primary">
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
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            新建样本
          </a>
        </div>
      </div>

      {/* Search & Filter */}
      <div
        class="card bg-base-100 border border-base-300"
        style="margin-bottom: 1rem;"
      >
        <div class="p-4" style="padding: 1rem 1.5rem;">
          <form
            method="GET"
            style="display: flex; gap: 0.75rem; align-items: center;"
          >
            <div style="flex: 1; position: relative;">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                style="position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none;"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                name="q"
                value={data.q}
                placeholder="搜索样本编号 / 条码 / 名称..."
                class="input input-bordered w-full"
                style="padding-left: 2.25rem;"
              />
            </div>
            <select
              name="status"
              class="select select-bordered"
              style="width: auto; min-width: 140px;"
            >
              <option value="">全部状态</option>
              <option
                value="registered"
                selected={data.status === "registered"}
              >
                已登记
              </option>
              <option
                value="submitted"
                selected={data.status === "submitted"}
              >
                已提交
              </option>
              <option value="received" selected={data.status === "received"}>
                已接收
              </option>
              <option
                value="qc_pending"
                selected={data.status === "qc_pending"}
              >
                QC待检
              </option>
              <option
                value="in_storage"
                selected={data.status === "in_storage"}
              >
                存储中
              </option>
              <option value="in_prep" selected={data.status === "in_prep"}>
                建库中
              </option>
              <option
                value="sequencing"
                selected={data.status === "sequencing"}
              >
                测序中
              </option>
              <option value="completed" selected={data.status === "completed"}>
                已完成
              </option>
            </select>
            <button type="submit" class="btn btn-secondary">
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
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              筛选
            </button>
          </form>
        </div>
      </div>

      {/* Table */}
      <div class="card bg-base-100 border border-base-300">
        <table class="table table-zebra">
          <thead>
            <tr>
              <th>样本编号</th>
              <th>条码</th>
              <th>名称</th>
              <th>状态</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((sample) => (
              <tr key={sample.id}>
                <td>
                  <a
                    href={`/samples/${sample.id}`}
                    class="link link-primary"
                    style="font-weight: 500;"
                  >
                    {sample.sampleCode}
                  </a>
                </td>
                <td>
                  <span class="font-mono">{sample.barcode}</span>
                </td>
                <td>
                  {sample.sampleName ?? (
                    <span style="color: var(--muted);">—</span>
                  )}
                </td>
                <td>
                  <StatusBadge status={sample.status} />
                </td>
                <td style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: var(--muted);">
                  {new Date(sample.createdAt).toLocaleDateString("zh-CN")}
                </td>
                <td>
                  <a
                    href={`/samples/${sample.id}`}
                    class="btn btn-ghost btn-sm"
                  >
                    详情
                  </a>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <div class="flex flex-col items-center gap-2 py-8 text-base-content/40">
                    <svg
                      width="40"
                      height="40"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      style="opacity: 0.3;"
                    >
                      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    <span>暂无样本数据</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        baseUrl="/samples"
      />
    </div>
  );
});
