import type { Status } from "../types/ui";

export function StatusBadge({ status }: { status: Status | string }) {
  const slug = status.toLowerCase().replaceAll(" ", "-");
  return <span className={`status status-${slug}`}>{status}</span>;
}
