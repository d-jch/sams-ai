import { useEffect, useRef } from "preact/hooks";
import { renderBarcodeSVG } from "../lib/barcode.ts";

interface BarcodeLabelProps {
  barcode: string;
  sampleCode: string;
  sampleName?: string | null;
  width?: number;
  height?: number;
}

/**
 * A single barcode label for printing.
 * Renders as a self-contained element that can be printed via window.print().
 */
export default function BarcodeLabel(
  { barcode, sampleCode, sampleName, width = 280, height = 80 }:
    BarcodeLabelProps,
) {
  const svgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (svgRef.current) {
      const showSuffix = sampleName && sampleName !== sampleCode;
      svgRef.current.innerHTML = renderBarcodeSVG(
        barcode,
        width,
        height,
        true,
        showSuffix ? sampleName! : undefined,
      );
    }
  }, [barcode, sampleCode, sampleName, width, height]);

  return (
    <div
      class="barcode-label"
      style="display: inline-flex; flex-direction: column; align-items: center; padding: 0.5rem; border: 1px dashed #ccc; background: #fff; color: #000; font-family: 'JetBrains Mono', monospace; page-break-inside: avoid;"
    >
      <div ref={svgRef} />
    </div>
  );
}
