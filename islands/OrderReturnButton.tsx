import { useState } from "preact/hooks";

interface OrderReturnButtonProps {
  orderId: string;
}

export default function OrderReturnButton({ orderId }: OrderReturnButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleReturn() {
    if (
      !confirm(
        "确定要退回该订单吗？退回后订单将变为草稿状态，客户可以修改后重新提交。",
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/return`, {
        method: "POST",
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error?.message || "退回失败");
        return;
      }

      // Redirect to orders list — draft orders are hidden from the default view
      globalThis.location.href = "/orders";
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
      onClick={handleReturn}
      disabled={loading}
    >
      {loading ? "退回中…" : "退回订单"}
    </button>
  );
}
