interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md";
}

const statusStyles: Record<string, { variant: string; label: string }> = {
  draft: { variant: "badge-ghost", label: "草稿" },
  submitted: { variant: "badge-info", label: "已提交" },
  registered: { variant: "badge-ghost", label: "已登记" },
  received: { variant: "badge-info", label: "已接收" },
  qc_pending: { variant: "badge-warning", label: "QC待检" },
  qc_passed: { variant: "badge-success", label: "QC通过" },
  qc_failed: { variant: "badge-error", label: "QC失败" },
  in_storage: { variant: "badge-info", label: "存储中" },
  in_prep: { variant: "badge-accent", label: "建库中" },
  sequencing: { variant: "badge-info", label: "测序中" },
  analysis: { variant: "badge-accent", label: "分析中" },
  completed: { variant: "badge-success", label: "已完成" },
  archived: { variant: "badge-ghost", label: "已归档" },
  destroyed: { variant: "badge-error", label: "已销毁" },
  returned: { variant: "badge-ghost", label: "已退回" },
  quoted: { variant: "badge-info", label: "已报价" },
  confirmed: { variant: "badge-success", label: "已确认" },
  in_progress: { variant: "badge-warning", label: "进行中" },
  cancelled: { variant: "badge-error", label: "已取消" },
  invoiced: { variant: "badge-accent", label: "已开票" },
  paid: { variant: "badge-success", label: "已付款" },
};

export function StatusBadge({ status, size = "sm" }: StatusBadgeProps) {
  const info = statusStyles[status] ??
    { variant: "badge-ghost", label: status };
  const sizeClass = size === "md" ? "badge-md" : "badge-sm";

  return (
    <span class={`badge ${info.variant} ${sizeClass}`}>
      {info.label}
    </span>
  );
}
