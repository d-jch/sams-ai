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
          <div class="sams-eyebrow">Reagent Management</div>
          <h1 class="sams-page-title-gradient">试剂管理</h1>
          <p class="sams-page-subtitle">管理试剂库存、有效期和使用记录</p>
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
            <path d="M9 3h6v4l3 8H6l3-8V3zM6 15h12M8 3h8" />
          </svg>
          <span>功能开发中，敬请期待</span>
        </div>
      </div>
    </div>
  );
});
