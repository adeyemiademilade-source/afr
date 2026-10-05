import { Link } from "@inertiajs/react";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  FileCheck,
  FileText,
  Loader2,
  Pencil,
  Send,
  Wallet,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { STATUS_LABELS, STATUS_TONE as COARSE_TONE, stageLabel, type Tone } from "@/lib/order-status";

// Shared by every client-portal page that shows a status or a "View"
// action, so they read the same everywhere: the icon at normal size, its
// label small beside it.

// Tone -> text colour. Same palette the StatusBadge pills use.
export const TONE_TEXT: Record<Tone, string> = {
  green: "text-[#373461]",
  gold: "text-[#8A6D1D]",
  red: "text-[#B3401F]",
  gray: "text-[#0A1F1C]/65",
  blue: "text-[#1D4ED8]",
};

// What a tone alone says, for statuses that don't have an icon of their
// own (payment history).
export const TONE_ICON: Record<Tone, LucideIcon> = {
  green: CheckCircle2,
  gold: Clock,
  red: XCircle,
  gray: Circle,
  blue: Loader2,
};

// Colour for every status / stage value: the coarse order statuses plus
// the finer per-service stages (ServiceOrder sub_status).
const STATUS_TONES: Record<string, Tone> = {
  draft: "gray",
  payment_received: "blue",
  documents_requested: "gold",
  documents_received: "blue",
  cac_submitted: "blue",
  cac_processing: "blue",
  cac_approved: "green",
  cac_rejected: "red",
  ...COARSE_TONE,
};

export const STATUS_ICON: Record<string, LucideIcon> = {
  draft: Pencil,
  pending_payment: Clock,
  payment_received: Wallet,
  documents_requested: FileText,
  documents_received: FileCheck,
  cac_submitted: Send,
  cac_processing: Loader2,
  cac_approved: BadgeCheck,
  cac_rejected: XCircle,
  in_progress: Loader2,
  completed: CheckCircle2,
  cancelled: XCircle,
};

// Icons for the other small status vocabularies on client pages.
export const SLA_ICON: Record<string, LucideIcon> = {
  on_track: CheckCircle2,
  at_risk: AlertTriangle,
  breached: XCircle,
};

export const OBLIGATION_ICON: Record<string, LucideIcon> = {
  upcoming: CalendarClock,
  due_soon: Clock,
  overdue: AlertTriangle,
  completed: CheckCircle2,
};

export const REVIEW_ICON: Record<string, LucideIcon> = {
  pending: Clock,
  approved: CheckCircle2,
  rejected: XCircle,
};

/**
 * An icon at normal size with its label small beside it, both in the
 * tone's colour. The building block for every status on these pages.
 */
export function IconLabel({ icon: Icon, label, tone = "gray" }: { icon: LucideIcon; label: string; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${TONE_TEXT[tone]}`}>
      <Icon className="h-4 w-4 shrink-0 md:h-5 md:w-5" aria-hidden="true" />
      <span className="text-[11px] font-semibold">{label}</span>
    </span>
  );
}

/**
 * An order / service status or stage. `label` defaults to the shared
 * wording (lib/order-status) so a status reads the same on every page.
 */
export function StatusIcon({ status, label }: { status: string; label?: string }) {
  return (
    <IconLabel
      icon={STATUS_ICON[status] ?? Circle}
      label={label ?? STATUS_LABELS[status] ?? stageLabel(status)}
      tone={STATUS_TONES[status] ?? "gray"}
    />
  );
}

// The look of a "View" action, without being a link — for use inside a
// row that is already one.
export function ViewLabel() {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Eye className="h-4 w-4 shrink-0 md:h-5 md:w-5" aria-hidden="true" />
      <span className="text-[11px] font-semibold">View</span>
    </span>
  );
}

/**
 * "View" as an eye icon with a small label. `label` is the accessible name
 * ("View Branding Package") since the visible text is just "View".
 */
export function ViewLink({ href, label, external = false }: { href: string; label: string; external?: boolean }) {
  const className = "inline-flex items-center text-[#0A1F1C]/60 hover:text-[#0A1F1C]";

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={className}>
        <ViewLabel />
      </a>
    );
  }

  return (
    <Link href={href} aria-label={label} className={className}>
      <ViewLabel />
    </Link>
  );
}
