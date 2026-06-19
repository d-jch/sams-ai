import { useState } from "preact/hooks";

interface OrderDeleteButtonProps {
  orderId: string;
}

export default function OrderDeleteButton({ orderId }: OrderDeleteButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    if (!confirm("确定要删除该草稿订单吗？删除后无法恢复。")) {
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/v1/portal/orders/${orderId}/delete`, {
        method: "POST",
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error?.message || "删除失败");
        return;
      }

      // Redirect to order list
      globalThis.location.href = "/portal/my-orders";
    } catch {
      alert("网络错误，请重试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      class="sams-btn sams-btn-danger"
      onClick={handleDelete}
      disabled={loading}
    >
      {loading ? "删除中…" : "删除订单"}
    </button>
  );
}
