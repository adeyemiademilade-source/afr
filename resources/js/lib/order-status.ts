import { formatMoney } from "@/lib/currency";

// Shared by the client's My Orders list and both order view pages
// (services/Show.tsx, business-registration/Show.tsx) so a status reads
// the same everywhere.

export type Tone = "green" | "gold" | "red" | "gray" | "blue";

// The coarse status every order shares (ServiceOrder.status, and
// Engagement::status()'s rollup of it).
export const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Pending payment",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const STATUS_TONE: Record<string, Tone> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

// Richer per-order stage (ServiceOrder.details.sub_status) — the CAC
// filing stages plus whatever other types set. Anything unlisted falls
// back to a humanized version of the raw value.
export const SUB_STATUS_LABELS: Record<string, string> = {
  payment_received: "Payment received",
  documents_requested: "Documents requested",
  documents_received: "Documents received",
  cac_submitted: "Submitted to CAC",
  cac_processing: "Processing at CAC",
  cac_approved: "Approved",
  cac_rejected: "Rejected by CAC",
};

export function humanize(value: string): string {
  const spaced = value.replace(/_/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? humanize(status);
}

export function stageLabel(subStatus: string): string {
  return SUB_STATUS_LABELS[subStatus] ?? humanize(subStatus);
}

export function formatNaira(value: number | string | null | undefined): string {
  // Shown in the visitor's display currency (naira unless they're abroad or
  // picked another) — see lib/currency.ts. Admin screens are always naira.
  return formatMoney(value);
}

// dd/mm/yy, same as the order page always used. A bare date
// ("2026-09-28", e.g. a compliance due date) is split by hand — passing
// it to Date() parses it as UTC and can land on the previous day for
// clients west of UTC.
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";

  const bare = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (bare) return `${bare[3]}/${bare[2]}/${bare[1].slice(-2)}`;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}
