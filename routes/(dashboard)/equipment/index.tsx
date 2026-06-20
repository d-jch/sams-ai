import { page } from "fresh";
import { define } from "../../../utils.ts";

export const handler = define.handlers({
  GET(_ctx) {
    return page({});
  },
});

export default define.page<typeof handler>(() => {
  return (
    <div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            Equipment Management
          </div>
          <h1 class="text-2xl font-bold gradient-title">设备管理</h1>
          <p class="text-sm text-base-content/60">
            管理实验室设备、维护记录和校准计划
          </p>
        </div>
      </div>
      <div class="card bg-base-100 border border-base-300">
        <div class="flex flex-col items-center gap-2 py-8 text-base-content/40">
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
          <span>功能开发中，敬请期待</span>
        </div>
      </div>
    </div>
  );
});
