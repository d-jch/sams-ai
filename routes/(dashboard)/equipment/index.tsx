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
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">Equipment Management</div>
          <h1 class="sams-page-title-gradient">设备管理</h1>
          <p class="sams-page-subtitle">管理实验室设备、维护记录和校准计划</p>
        </div>
      </div>
      <div class="sams-card">
        <div class="sams-empty">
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
