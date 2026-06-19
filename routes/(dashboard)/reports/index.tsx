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
          <div class="sams-eyebrow">Reports & Statistics</div>
          <h1 class="sams-page-title-gradient">报表统计</h1>
          <p class="sams-page-subtitle">查看业务数据报表和运营统计分析</p>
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
            <path d="M3 3v18h18M7 16l4-4 4 4 5-7" />
          </svg>
          <span>功能开发中，敬请期待</span>
        </div>
      </div>
    </div>
  );
});
