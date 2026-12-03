export function StatusPill({ label }: { label: string }) {
  const tone =
    label === "在用"
      ? "success"
      : label === "待盘点"
        ? "warning"
        : label === "维修中"
          ? "danger"
          : "neutral";

  return <span className={`status-pill ${tone}`}>{label}</span>;
}
