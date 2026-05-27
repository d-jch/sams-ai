interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md";
}

const statusStyles: Record<string, { color: string; label: string }> = {
  registered:  { color: "gray",   label: "已登记" },
  received:    { color: "blue",   label: "已接收" },
  qc_pending:  { color: "yellow", label: "QC待检" },
  qc_passed:   { color: "green",  label: "QC通过" },
  qc_failed:   { color: "red",    label: "QC失败" },
  in_storage:  { color: "blue",   label: "存储中" },
  in_prep:     { color: "purple", label: "建库中" },
  sequencing:  { color: "blue",   label: "测序中" },
  analysis:    { color: "purple", label: "分析中" },
  completed:   { color: "green",  label: "已完成" },
  archived:    { color: "gray",   label: "已归档" },
  destroyed:   { color: "red",    label: "已销毁" },
  returned:    { color: "gray",   label: "已退回" },
  draft:       { color: "gray",   label: "草稿" },
  quoted:      { color: "blue",   label: "已报价" },
  confirmed:   { color: "green",  label: "已确认" },
  in_progress: { color: "yellow", label: "进行中" },
  cancelled:   { color: "red",    label: "已取消" },
  invoiced:    { color: "purple", label: "已开票" },
  paid:        { color: "green",  label: "已付款" },
};

export function StatusBadge({ status, size = "sm" }: StatusBadgeProps) {
  const info = statusStyles[status] ?? { color: "gray", label: status };
  const badgeClass = `sams-badge sams-badge-${info.color}`;
  const sizeStyle = size === "md" ? "font-size: 0.75rem; padding: 0.25rem 0.75rem;" : "";

  return (
    <span class={badgeClass} style={sizeStyle}>
      {info.label}
    </span>
  );
}
