import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";

interface ScannedSample {
  id: string;
  sampleCode: string;
  barcode: string;
  sampleName: string | null;
  organism: string | null;
  status: string;
  sampleType: string | null;
  customerName: string | null;
  receivedDate: string | null;
  receivedAt?: string | null;
}

export default function BarcodeScanner() {
  const barcode = useSignal("");
  const scanning = useSignal(false);
  const error = useSignal("");
  const currentSample = useSignal<ScannedSample | null>(null);
  const received = useSignal<ScannedSample[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function lookupBarcode(code: string) {
    if (!code.trim()) return;
    scanning.value = true;
    error.value = "";
    currentSample.value = null;

    try {
      const res = await fetch(
        `/api/v1/samples/barcode/${encodeURIComponent(code.trim())}`,
      );
      const json = await res.json();

      if (!res.ok) {
        error.value = json.error?.message ?? "未找到样本";
        return;
      }

      currentSample.value = json.data;
    } catch {
      error.value = "查询失败，请重试";
    } finally {
      scanning.value = false;
    }
  }

  async function receiveSample() {
    if (!currentSample.value) return;
    scanning.value = true;
    error.value = "";

    try {
      const res = await fetch(`/api/v1/samples/${currentSample.value.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "received", notes: "条码扫描接收" }),
      });
      const json = await res.json();

      if (!res.ok) {
        error.value = json.error?.message ?? "接收失败";
        return;
      }

      const updated = json.data;
      received.value = [
        {
          ...currentSample.value,
          ...updated,
          status: "received",
          receivedDate: updated.receivedDate ?? updated.receivedAt ?? null,
        },
        ...received.value,
      ];
      currentSample.value = null;
      barcode.value = "";
      inputRef.current?.focus();
    } catch {
      error.value = "接收失败，请重试";
    } finally {
      scanning.value = false;
    }
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (currentSample.value) {
        receiveSample();
      } else {
        lookupBarcode(barcode.value);
      }
    }
  }

  return (
    <div>
      {/* Scanner input */}
      <div
        class="card bg-base-100 border border-base-300"
        style="margin-bottom: 1.5rem;"
      >
        <div class="p-4 border-b border-base-300">
          <span style="font-weight: 600; font-size: 0.9rem;">条码扫描</span>
          <span style="font-size: 0.78rem; color: var(--muted);">
            扫描或输入条码，按回车查询
          </span>
        </div>
        <div class="p-4">
          <div style="display: flex; gap: 0.75rem; align-items: flex-end;">
            <div class="form-control" style="flex: 1;">
              <label class="label">
                <span class="label-text">条码</span>
              </label>
              <input
                ref={inputRef}
                type="text"
                class="input input-bordered w-full font-mono"
                placeholder="扫描条码或输入 SAM-..."
                value={barcode.value}
                onInput={(e) =>
                  barcode.value = (e.target as HTMLInputElement).value}
                onKeyDown={handleKeyDown}
                disabled={scanning.value}
                style="font-size: 1.1rem; letter-spacing: 0.05em;"
              />
            </div>
            <button
              type="button"
              class="btn btn-primary"
              onClick={() => lookupBarcode(barcode.value)}
              disabled={scanning.value || !barcode.value.trim()}
              style="height: 2.5rem;"
            >
              {scanning.value ? "查询中..." : "查询"}
            </button>
          </div>

          {error.value && (
            <div
              class="alert alert-error"
              style="margin-top: 0.75rem;"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                style="flex-shrink: 0;"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
              <span>{error.value}</span>
            </div>
          )}
        </div>
      </div>

      {/* Current sample */}
      {currentSample.value && (
        <div
          class="card bg-base-100 border border-base-300"
          style="margin-bottom: 1.5rem; border-color: var(--accent);"
        >
          <div
            class="p-4 border-b border-base-300"
            style="background: linear-gradient(135deg, rgba(99,102,241,0.1), rgba(168,85,247,0.1));"
          >
            <span style="font-weight: 600; font-size: 0.9rem; color: var(--accent);">
              待接收样本
            </span>
          </div>
          <div class="p-4">
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-bottom: 1rem;">
              <div>
                <div style="font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em;">
                  样本编号
                </div>
                <div style="font-family: 'JetBrains Mono', monospace; font-weight: 600; margin-top: 0.25rem;">
                  {currentSample.value.sampleCode}
                </div>
              </div>
              <div>
                <div style="font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em;">
                  条码
                </div>
                <div style="font-family: 'JetBrains Mono', monospace; margin-top: 0.25rem;">
                  {currentSample.value.barcode}
                </div>
              </div>
              <div>
                <div style="font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em;">
                  状态
                </div>
                <div style="margin-top: 0.25rem;">
                  <span
                    class={`badge badge-${
                      currentSample.value.status === "registered"
                        ? "warning"
                        : "info"
                    }`}
                  >
                    {currentSample.value.status}
                  </span>
                </div>
              </div>
              <div>
                <div style="font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em;">
                  名称
                </div>
                <div style="margin-top: 0.25rem;">
                  {currentSample.value.sampleName ?? "—"}
                </div>
              </div>
              <div>
                <div style="font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em;">
                  类型
                </div>
                <div style="margin-top: 0.25rem;">
                  {currentSample.value.sampleType ?? "—"}
                </div>
              </div>
              <div>
                <div style="font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em;">
                  客户
                </div>
                <div style="margin-top: 0.25rem;">
                  {currentSample.value.customerName ?? "—"}
                </div>
              </div>
            </div>

            <div style="display: flex; gap: 0.75rem;">
              <button
                type="button"
                class="btn btn-primary"
                onClick={receiveSample}
                disabled={scanning.value}
              >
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
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                确认接收 (Enter)
              </button>
              <button
                type="button"
                class="btn btn-ghost"
                onClick={() => {
                  currentSample.value = null;
                  inputRef.current?.focus();
                }}
              >
                跳过
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Received list */}
      {received.value.length > 0 && (
        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300">
            <span style="font-weight: 600; font-size: 0.9rem;">本次已接收</span>
            <span style="font-size: 0.78rem; color: var(--accent);">
              {received.value.length} 个样本
            </span>
          </div>
          <div class="p-4" style="padding: 0;">
            <table class="table table-zebra">
              <thead>
                <tr>
                  <th>编号</th>
                  <th>条码</th>
                  <th>名称</th>
                  <th>类型</th>
                  <th>客户</th>
                  <th>状态</th>
                  <th>接收时间</th>
                </tr>
              </thead>
              <tbody>
                {received.value.map((s: ScannedSample) => (
                  <tr key={s.id}>
                    <td style="font-family: 'JetBrains Mono', monospace; font-size: 0.8rem;">
                      {s.sampleCode}
                    </td>
                    <td style="font-family: 'JetBrains Mono', monospace; font-size: 0.8rem;">
                      {s.barcode}
                    </td>
                    <td>{s.sampleName ?? "—"}</td>
                    <td>{s.sampleType ?? "—"}</td>
                    <td>{s.customerName ?? "—"}</td>
                    <td>
                      <span class="badge badge-success">
                        {s.status}
                      </span>
                    </td>
                    <td style="font-size: 0.8rem; color: var(--muted);">
                      {s.receivedDate
                        ? new Date(s.receivedDate).toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
