import { useState } from "preact/hooks";

interface ReactionResult {
  id: string;
  reactionId: string;
  fileKind: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  uploadedAt: string;
}

interface Reaction {
  id: string;
  orderItemId: string;
  reactionIndex: number;
  sampleName: string;
  primerName: string;
  templateType: string | null;
  sequencingRequirement: string | null;
  results: ReactionResult[];
}

interface ResultUploadProps {
  orderId: string;
  reactions: Reaction[];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const FILE_KIND_LABELS: Record<string, string> = {
  ab1: "AB1",
  seq: "SEQ",
  fasta: "FASTA",
  pdf: "PDF",
  txt: "TXT",
  zip: "ZIP",
  qc_report: "QC",
};

export default function ResultUpload(
  { orderId, reactions: initialReactions }: ResultUploadProps,
) {
  const [reactions] = useState(initialReactions);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function handleUpload(
    reactionId: string,
    fileKind: string,
    file: File,
  ) {
    const key = `${reactionId}-${fileKind}`;
    setUploading(key);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("reactionId", reactionId);
      formData.append("fileKind", fileKind);
      formData.append("file", file);

      const resp = await fetch(
        `/api/v1/orders/${orderId}/results/upload`,
        { method: "POST", body: formData },
      );

      if (!resp.ok) {
        const body = await resp.json();
        throw new Error(body.error?.message ?? "Upload failed");
      }

      // Refresh the page to show the new result
      globalThis.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(null);
    }
  }

  async function handleDelete(resultId: string) {
    if (!confirm("确定要删除这个结果文件吗？")) return;

    setDeleting(resultId);
    setError(null);

    try {
      const resp = await fetch(`/api/v1/results/${resultId}`, {
        method: "DELETE",
      });

      if (!resp.ok) {
        const body = await resp.json();
        throw new Error(body.error?.message ?? "Delete failed");
      }

      // Refresh the page
      globalThis.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(null);
    }
  }

  function handleFileSelect(
    reactionId: string,
    fileKind: string,
  ) {
    const input = document.createElement("input");
    input.type = "file";
    const acceptMap: Record<string, string> = {
      ab1: ".ab1",
      seq: ".seq",
      fasta: ".fasta,.fa,.fna",
      pdf: ".pdf",
      txt: ".txt",
      zip: ".zip",
      qc_report: ".pdf,.txt",
    };
    input.accept = acceptMap[fileKind] ?? "*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) handleUpload(reactionId, fileKind, file);
    };
    input.click();
  }

  // Group reactions by sample name
  const grouped = new Map<string, Reaction[]>();
  for (const r of reactions) {
    const key = r.sampleName;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(r);
  }

  return (
    <div class="card bg-base-100 border border-base-300">
      <div class="card-title px-6 pt-4">
        <span style="font-weight: 600; font-size: 0.9rem;">测序结果</span>
      </div>
      <div class="card-body p-4">
        {error && (
          <div
            class="alert alert-error"
            style="margin-bottom: 1rem;"
          >
            {error}
          </div>
        )}

        {Array.from(grouped.entries()).map(([sampleName, sampleReactions]) => (
          <div key={sampleName} style="margin-bottom: 1.5rem;">
            <div style="font-weight: 600; font-size: 0.88rem; margin-bottom: 0.5rem; color: var(--muted);">
              样品: {sampleName}
            </div>
            <table class="table table-zebra">
              <thead>
                <tr>
                  <th>引物</th>
                  <th>模板类型</th>
                  <th>已上传文件</th>
                  <th style="text-align: right;">操作</th>
                </tr>
              </thead>
              <tbody>
                {sampleReactions.map((reaction) => (
                  <tr key={reaction.id}>
                    <td style="font-weight: 500;">{reaction.primerName}</td>
                    <td style="color: var(--muted); font-size: 0.82rem;">
                      {reaction.templateType ?? "—"}
                    </td>
                    <td>
                      {reaction.results.length === 0
                        ? (
                          <span style="color: var(--muted); font-size: 0.82rem;">
                            暂无
                          </span>
                        )
                        : (
                          <div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">
                            {reaction.results.map((result) => (
                              <div
                                key={result.id}
                                style="display: flex; align-items: center; gap: 0.4rem; background: var(--surface-2, #f3f4f6); padding: 0.25rem 0.5rem; border-radius: 0.375rem; font-size: 0.78rem;"
                              >
                                <span style="background: var(--accent, #3b82f6); color: white; padding: 0.1rem 0.35rem; border-radius: 0.25rem; font-size: 0.7rem; font-weight: 600;">
                                  {FILE_KIND_LABELS[result.fileKind] ??
                                    result.fileKind.toUpperCase()}
                                </span>
                                <span>{result.originalFilename}</span>
                                <span style="color: var(--muted);">
                                  ({formatFileSize(result.fileSizeBytes)})
                                </span>
                                <a
                                  href={`/api/v1/results/${result.id}/download`}
                                  f-client-nav={false}
                                  style="color: var(--accent, #3b82f6); text-decoration: none; font-size: 0.75rem;"
                                  title="下载"
                                >
                                  ↓
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(result.id)}
                                  disabled={deleting === result.id}
                                  style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 0.75rem; padding: 0;"
                                  title="删除"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                    </td>
                    <td style="text-align: right;">
                      <div style="display: flex; gap: 0.25rem; justify-content: flex-end;">
                        {["ab1", "seq"].map((kind) => {
                          const key = `${reaction.id}-${kind}`;
                          return (
                            <button
                              key={kind}
                              type="button"
                              class="btn btn-sm"
                              disabled={uploading === key}
                              onClick={() =>
                                handleFileSelect(reaction.id, kind)}
                            >
                              {uploading === key
                                ? "上传中..."
                                : `上传 ${kind.toUpperCase()}`}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
