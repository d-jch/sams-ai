import { renderBarcodeSVG } from "../lib/barcode.ts";

interface BarcodeItem {
  barcode: string;
  sampleCode: string;
  sampleName?: string | null;
}

interface BarcodePrintProps {
  items: BarcodeItem[];
  buttonLabel?: string;
}

export default function BarcodePrint(
  { items, buttonLabel = "打印条码标签" }: BarcodePrintProps,
) {
  function handlePrint() {
    const labels = items.map((item) => {
      const showSuffix = item.sampleName &&
        item.sampleName !== item.sampleCode;
      const svg = renderBarcodeSVG(
        item.barcode,
        280,
        80,
        true,
        showSuffix ? item.sampleName! : undefined,
      );
      return `
        <div style="display: inline-block; padding: 8px; border: 1px dashed #ccc; margin: 4px; text-align: center; font-family: 'JetBrains Mono', monospace; page-break-inside: avoid;">
          ${svg}
        </div>`;
    }).join("");

    const printWindow = globalThis.open("", "_blank", "width=800,height=600");
    if (!printWindow) return;

    printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>条码标签</title>
  <style>
    @media print {
      @page { margin: 10mm; size: auto; }
      body { margin: 0; }
    }
    body { font-family: 'JetBrains Mono', monospace; }
  </style>
</head>
<body style="display: flex; flex-wrap: wrap; gap: 4px; padding: 10px;">
  ${labels}
</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 300);
  }

  if (items.length === 0) return null;

  return (
    <button
      type="button"
      class="sams-btn sams-btn-ghost"
      onClick={handlePrint}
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
        <polyline points="6 9 6 2 18 2 18 9" />
        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <rect x="6" y="14" width="12" height="8" />
      </svg>
      {buttonLabel}
    </button>
  );
}
