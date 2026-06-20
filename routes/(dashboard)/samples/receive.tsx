import { page } from "fresh";
import { define } from "../../../utils.ts";
import BarcodeScanner from "../../../islands/BarcodeScanner.tsx";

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
            batch receive
          </div>
          <h1 class="text-2xl font-bold gradient-title">批量接收</h1>
          <p class="text-sm text-base-content/60">扫描条码快速接收样本入库</p>
        </div>
        <a href="/samples" class="btn btn-ghost">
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
          返回列表
        </a>
      </div>

      <BarcodeScanner />
    </div>
  );
});
