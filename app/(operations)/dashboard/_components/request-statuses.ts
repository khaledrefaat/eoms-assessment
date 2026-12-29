import type { RequestStatus } from "@/lib/requests";

export const statuses: Record<RequestStatus, { label: string; color: string; description: string }> = {
  pending: { label: "Pending", color: "bg-status-warning text-status-warning-foreground", description: "Awaiting acceptance" },
  accepted: { label: "Accepted", color: "bg-status-info text-status-info-foreground", description: "Assigned to a provider" },
  completed: { label: "Completed", color: "bg-status-success text-status-success-foreground", description: "Requests fulfilled" },
  cancelled: { label: "Cancelled", color: "bg-status-inactive text-status-inactive-foreground", description: "Requests cancelled" },
};

