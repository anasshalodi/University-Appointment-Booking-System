import type { AppointmentStatus } from "@/types";

export default function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>;
}
