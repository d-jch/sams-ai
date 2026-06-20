import { page } from "fresh";
import { define } from "../../../utils.ts";
import { hasPermission } from "../../../lib/auth/rbac.ts";
import {
  listSangerOperationalReportRows,
  sangerOperationalReportToCsv,
} from "../../../lib/domain/report.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "report:read")) {
      return new Response("Forbidden", { status: 403 });
    }

    if (ctx.url.searchParams.get("format") === "csv") {
      const rows = await listSangerOperationalReportRows();
      const csv = sangerOperationalReportToCsv(rows);
      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="sanger-operational-report.csv"',
        },
      });
    }

    return page({});
  },
});

export default define.page<typeof handler>(() => {
  return (
    <div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            Reports & Statistics
          </div>
          <h1 class="text-2xl font-bold gradient-title">报表统计</h1>
          <p class="text-sm text-base-content/60">
            导出 Sanger MVP 运营数据，用于核对订单、收样和结果交付进度
          </p>
        </div>
      </div>
      <div class="card bg-base-100 border border-base-300">
        <div class="p-4 border-b border-base-300">
          <div class="font-semibold">Sanger 运营报表</div>
          <div class="text-sm text-base-content/60 mt-1">
            CSV
            包含订单、客户、样本条码、收样时间、反应、引物、结果文件数量和最新上传时间。当前数据模型没有独立
            delivered_at 字段，导出中使用 completed_date 列表示订单完成日期。
          </div>
        </div>
        <div class="flex flex-col items-start gap-3 p-4">
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="M3 3v18h18M7 16l4-4 4 4 5-7" />
          </svg>
          <a
            href="/reports?format=csv"
            f-client-nav={false}
            class="btn btn-primary"
          >
            导出 CSV
          </a>
        </div>
      </div>
    </div>
  );
});
