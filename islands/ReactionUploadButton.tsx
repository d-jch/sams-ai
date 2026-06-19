import { useState } from "preact/hooks";

interface ReactionUploadButtonProps {
  orderId: string;
  reactionId: string;
}

export default function ReactionUploadButton(
  { orderId, reactionId }: ReactionUploadButtonProps,
) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(file: File) {
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("reactionId", reactionId);
      formData.append(
        "fileKind",
        file.name.toLowerCase().endsWith(".ab1") ? "ab1" : "seq",
      );
      formData.append("file", file);

      const resp = await fetch(
        `/api/v1/orders/${orderId}/results/upload`,
        { method: "POST", body: formData },
      );

      if (!resp.ok) {
        const body = await resp.json();
        throw new Error(body.error?.message ?? "Upload failed");
      }

      globalThis.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      setUploading(false);
    }
  }

  function handleClick() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".ab1,.seq";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) handleUpload(file);
    };
    input.click();
  }

  return (
    <div style="display: inline-flex; flex-direction: column; align-items: flex-end; gap: 0.25rem;">
      <button
        type="button"
        class="sams-btn sams-btn-sm"
        disabled={uploading}
        onClick={handleClick}
      >
        {uploading ? "上传中..." : "上传"}
      </button>
      {error && (
        <span style="color: #ef4444; font-size: 0.72rem; max-width: 120px; text-align: right;">
          {error}
        </span>
      )}
    </div>
  );
}
