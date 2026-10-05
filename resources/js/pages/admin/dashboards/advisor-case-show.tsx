import React, { useState } from "react";
import { Head, Link, useForm, router } from "@inertiajs/react";
import { route } from "ziggy-js";
import StatusBadge from "@/components/admin/status-badge";
import ActivityTimeline, { type ActivityItem } from "@/components/admin/activity-timeline";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  CheckCheck,
  ClipboardList,
  FilePlus2,
  FileSearch,
  FileText,
  Info,
  Mail,
  MessageSquare,
  Phone,
  RotateCcw,
  Send,
  StickyNote,
  UserRound,
  X,
} from "lucide-react";

type IntakeItem = { label: string; answer: string | null };

type DocumentItem = {
  id: number;
  type: string;
  original_filename: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  source: "staff" | "client";
  created_at: string;
};

type DocumentRequestItem = { id: number; label: string; note: string | null; created_at: string; cancel_url: string };

type ServiceOrderItem = {
  id: number;
  reference: string;
  service_name: string | null;
  status: "pending_payment" | "in_progress" | "completed" | "cancelled";
  sub_status: string | null;
  paid: boolean;
  notes: string | null;
  documents_required: number;
  documents: DocumentItem[];
  // Open "please send us X" asks the client hasn't answered yet.
  requests: DocumentRequestItem[];
  update_url: string;
};

type CaseNoteItem = {
  id: number;
  content: string;
  author_name: string | null;
  created_at: string;
};

type CaseDetail = {
  // "engagement" = a full case; "order" = a single service order assigned
  // straight to the advisor. `partial` = the advisor only holds some of the
  // filings on someone else's case. URLs are built server-side.
  kind: "engagement" | "order";
  partial: boolean;
  urls: {
    resolve: string | null;
    notes: string | null;
    approve_pending: string;
    request_document: string;
    request_case_document: string | null;
  };
  id: number;
  reference: string;
  status: "pending_payment" | "in_progress" | "completed" | "cancelled";
  sla_status: string | null;
  created_at: string;
  completed_at: string | null;
  client: { name: string | null; email: string | null; phone: string | null };
  client_id: number;
  service_name: string | null;
  intake: IntakeItem[];
  proposed_name: string | null;
  proposed_domain: string | null;
  service_orders: ServiceOrderItem[];
  case_documents: DocumentItem[];
  case_requests: DocumentRequestItem[];
  notes: CaseNoteItem[];
  // Audit trail (who changed what) — scoped server-side to what this advisor may see.
  activity: ActivityItem[];
};

// ---------------------------------------------------------------------
// Palette + labels (same as the admin / advisor dashboards)
// ---------------------------------------------------------------------
const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_TONE: Record<string, "green" | "gold" | "red" | "gray" | "blue"> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

const SLA_LABEL: Record<string, string> = { on_track: "On track", at_risk: "At risk", breached: "Breached" };
const SLA_TONE: Record<string, "green" | "gold" | "red"> = { on_track: "green", at_risk: "gold", breached: "red" };

const DOC_TONE: Record<DocumentItem["status"], "green" | "gold" | "red"> = {
  pending: "gold",
  approved: "green",
  rejected: "red",
};

function tint(hex: string, alpha: number): string {
  const bigint = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(bigint >> 16) & 255}, ${(bigint >> 8) & 255}, ${bigint & 255}, ${alpha})`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

// Shared field styling. 16px on phones keeps iOS Safari from zooming the
// page when an input is focused; it drops to the compact admin size from md up.
const FIELD =
  "w-full rounded-xl border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[16px] text-[#0A1F1C] outline-none transition placeholder:text-[#0A1F1C]/35 focus:border-[#373461]/50 md:py-1.5 md:text-[13px]";
const LABEL = "mb-1 block text-[11px] font-medium text-[#0A1F1C]/50";

// ---------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------
// Round chevron used by every collapsible header on this page.
function Chevron({ open }: { open: boolean }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0A1F1C]/[0.05] text-[#0A1F1C]/60">
      <ChevronDown size={15} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
    </span>
  );
}

// `collapsible` turns the header into a toggle. The body stays mounted
// (just hidden) so half-typed notes / reasons aren't lost on collapse.
function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
  collapsible = false,
  defaultOpen = true,
  badge,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  badge?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const expanded = !collapsible || open;

  const heading = (
    <div className="min-w-0 text-left">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">{title}</span>
        {badge}
      </div>
      {subtitle && <div className="mt-0.5 text-[11.5px] text-[#0A1F1C]/45 md:text-[12px]">{subtitle}</div>}
    </div>
  );

  return (
    <div className={`rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 md:p-5 ${className}`}>
      <div className={`flex items-start justify-between gap-2 md:gap-3 ${expanded ? "mb-3 md:mb-4" : ""}`}>
        {collapsible ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex min-w-0 flex-1 items-start justify-between gap-2 text-left"
          >
            {heading}
            <Chevron open={open} />
          </button>
        ) : (
          heading
        )}
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={expanded ? "" : "hidden"}>{children}</div>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  sublabel,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sublabel?: string;
  accent: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white p-3 md:p-4">
      <div className="flex items-center gap-2.5 md:gap-3">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl md:h-9 md:w-9"
          style={{ background: tint(accent, 0.12) }}
        >
          <Icon size={16} style={{ color: accent }} />
        </span>
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold leading-none text-[#0A1F1C] md:text-[22px]">{value}</div>
          <div className="mt-1 truncate text-[11px] text-[#0A1F1C]/45 md:text-[12px]">{label}</div>
        </div>
      </div>
      {sublabel && <div className="mt-2 line-clamp-1 text-[10.5px] text-[#0A1F1C]/35 md:text-[11px]">{sublabel}</div>}
      <div
        className="-mx-3 -mb-3 mt-3 h-1 md:-mx-4 md:-mb-4"
        style={{ background: `linear-gradient(90deg, ${accent}, ${tint(accent, 0.15)})` }}
      />
    </div>
  );
}

// One uploaded document, with the advisor's approve/reject tools — the
// case-resolution equivalent of what admin's company-wide /admin/documents
// depository offers, but scoped to documents belonging to this advisor's
// own case (see AdvisorCaseController::authorizeDocumentOwnership).
function DocumentRow({ doc }: { doc: DocumentItem }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  function approve() {
    router.patch(route("admin.advisor.cases.documents.approve", doc.id), {}, { preserveScroll: true });
  }

  // Plain path: ziggy.js is generated and doesn't know the newer routes.
  function reopen() {
    router.patch(`/admin/my-cases/documents/${doc.id}/reopen`, {}, { preserveScroll: true });
  }

  function reject() {
    if (!reason.trim()) return;
    router.patch(
      route("admin.advisor.cases.documents.reject", doc.id),
      { rejection_reason: reason },
      { preserveScroll: true, onSuccess: () => setRejecting(false) }
    );
  }

  return (
    <div className="rounded-xl border border-[#0A1F1C]/8 p-3">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ background: tint("#373461", 0.1) }}
          >
            <FileText size={15} style={{ color: "#373461" }} />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-[#0A1F1C]">{doc.type}</div>
            <a
              href={route("admin.advisor.cases.documents.preview", doc.id)}
              target="_blank"
              rel="noreferrer"
              className="block truncate text-[11.5px] text-[#373461] hover:underline"
            >
              {doc.original_filename}
            </a>
            <div className="mt-0.5 text-[10.5px] text-[#0A1F1C]/35">
              {doc.source === "staff" ? "Uploaded by staff" : "Uploaded by client"} · {formatDate(doc.created_at)}
            </div>
          </div>
        </div>
        <div className="shrink-0 capitalize">
          <StatusBadge label={doc.status} tone={DOC_TONE[doc.status]} />
        </div>
      </div>

      {doc.status === "rejected" && doc.rejection_reason && (
        <p className="mt-2 rounded-lg bg-[#FBEEE9] px-2.5 py-1.5 text-[11.5px] leading-snug text-[#B3401F]">{doc.rejection_reason}</p>
      )}

      {doc.status !== "approved" && (
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <button
            onClick={approve}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EAE9F4] px-3 py-2 text-[12px] font-semibold text-[#373461] transition hover:bg-[#373461] hover:text-white sm:py-1.5"
          >
            <Check size={13} /> Approve
          </button>
          <button
            onClick={() => setRejecting((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FBEEE9] px-3 py-2 text-[12px] font-semibold text-[#B3401F] transition hover:bg-[#B3401F] hover:text-white sm:py-1.5"
          >
            <X size={13} /> Reject
          </button>
        </div>
      )}

      {doc.status !== "pending" && (
        <button
          onClick={reopen}
          className="mt-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#373461] hover:underline"
        >
          <RotateCcw size={12} /> Reopen for review
        </button>
      )}

      {rejecting && (
        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for rejecting…"
            className={`${FIELD} min-w-0 flex-1`}
          />
          <button
            onClick={reject}
            className="rounded-xl bg-[#B3401F] px-4 py-2 text-[12.5px] font-semibold text-white transition hover:brightness-95 md:py-1.5"
          >
            Send
          </button>
        </div>
      )}
    </div>
  );
}

// "Please send us X": ask the client for one more document, on a filing or
// (owner only) on the whole case. Lists what is still open, each cancellable.
function RequestDocumentForm({
  url,
  serviceOrderId,
  requests,
  title = "Ask the client for a document",
}: {
  url: string;
  serviceOrderId?: number;
  requests: DocumentRequestItem[];
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) return;
    setBusy(true);
    setErrors({});
    router.post(
      url,
      { label, note: note || null, ...(serviceOrderId ? { service_order_id: serviceOrderId } : {}) },
      {
        preserveScroll: true,
        onSuccess: () => {
          setLabel("");
          setNote("");
          setOpen(false);
        },
        onError: (errs) => setErrors(errs as Record<string, string>),
        onFinish: () => setBusy(false),
      }
    );
  }

  return (
    <div className="mt-4 border-t border-[#0A1F1C]/8 pt-3">
      {requests.length > 0 && (
        <div className="mb-3 space-y-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">Waiting on the client</div>
          {requests.map((r) => (
            <div key={r.id} className="flex items-start justify-between gap-2 rounded-xl bg-[#FBF3E1] px-3 py-2">
              <div className="min-w-0">
                <div className="break-words text-[12.5px] font-semibold text-[#8A6D1D]">{r.label}</div>
                {r.note && <div className="break-words text-[11.5px] text-[#0A1F1C]/60">{r.note}</div>}
                <div className="text-[10.5px] text-[#0A1F1C]/40">Asked {formatDate(r.created_at)}</div>
              </div>
              <button
                type="button"
                onClick={() => router.delete(r.cancel_url, { preserveScroll: true })}
                className="shrink-0 text-[11.5px] font-semibold text-[#B3401F] hover:underline"
              >
                Cancel
              </button>
            </div>
          ))}
        </div>
      )}

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#373461] hover:underline"
        >
          <FilePlus2 size={13} /> {title}
        </button>
      ) : (
        <form onSubmit={send} className="space-y-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={160}
            placeholder="What do you need? e.g. Proof of address"
            className={FIELD}
          />
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            placeholder="Optional note for the client"
            className={FIELD}
          />
          {(errors.label || errors.note) && <p className="text-[11.5px] text-[#B3401F]">{errors.label ?? errors.note}</p>}
          <div className="flex gap-2">
            <button
              disabled={busy || !label.trim()}
              className="rounded-xl bg-[#373461] px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50 md:py-1.5"
            >
              {busy ? "Sending…" : "Send request"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2 text-[12.5px] font-semibold text-[#0A1F1C]/60 hover:bg-[#0A1F1C]/[0.05] md:py-1.5"
            >
              Close
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// The core "work this filing" form — status, sub_status, the
// documents-required count, and a free-text note. See
// AdvisorCaseController::updateServiceOrder — status is deliberately
// limited to in_progress/completed here (pending_payment is payment-
// driven, cancelled is an admin decision).
function OrderUpdateForm({ order }: { order: ServiceOrderItem }) {
  // An unpaid filing moves to In progress by itself when the client pays, and
  // a cancelled one is an admin decision — so for both the status field is
  // read-only and isn't sent (the server refuses it anyway, see
  // AdvisorCaseController::guardStatusChange). Notes, sub-status and the
  // documents count stay editable.
  const statusLocked = !order.paid || order.status === "cancelled";

  const form = useForm({
    status: order.status === "pending_payment" || order.status === "cancelled" ? "in_progress" : order.status,
    sub_status: order.sub_status ?? "",
    documents_required: order.documents_required,
    notes: order.notes ?? "",
  });

  function save(e: React.FormEvent) {
    e.preventDefault();
    form.transform((data) =>
      statusLocked
        ? { sub_status: data.sub_status, documents_required: data.documents_required, notes: data.notes }
        : data
    );
    form.patch(order.update_url, { preserveScroll: true });
  }

  return (
    <form onSubmit={save} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <label className={LABEL}>Status</label>
        <select
          value={statusLocked ? order.status : form.data.status}
          onChange={(e) => form.setData("status", e.target.value)}
          disabled={statusLocked}
          className={`${FIELD} disabled:cursor-not-allowed disabled:bg-[#0A1F1C]/[0.03] disabled:text-[#0A1F1C]/50`}
        >
          {statusLocked ? (
            <option value={order.status}>{STATUS_LABEL[order.status] ?? order.status}</option>
          ) : (
            <>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
            </>
          )}
        </select>
        {!order.paid && order.status !== "cancelled" && (
          <p className="mt-1 text-[11px] leading-snug text-[#8A6D1D]">
            Awaiting payment — this moves to In progress on its own once the client pays.
          </p>
        )}
        {order.status === "cancelled" && (
          <p className="mt-1 text-[11px] leading-snug text-[#0A1F1C]/45">Cancelled — only admin can reopen this order.</p>
        )}
        {form.errors.status && <p className="mt-1 text-[11px] leading-snug text-[#B3401F]">{form.errors.status}</p>}
      </div>
      <div>
        <label className={LABEL}>Documents required</label>
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={form.data.documents_required}
          onChange={(e) => form.setData("documents_required", Number(e.target.value))}
          className={FIELD}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL}>Sub-status (e.g. &quot;documents requested&quot;, &quot;filed with CAC&quot;)</label>
        <input value={form.data.sub_status} onChange={(e) => form.setData("sub_status", e.target.value)} className={FIELD} />
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL}>Notes</label>
        <textarea rows={3} value={form.data.notes} onChange={(e) => form.setData("notes", e.target.value)} className={FIELD} />
      </div>
      <button
        disabled={form.processing}
        className="rounded-xl bg-[#373461] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#2C2A50] disabled:opacity-50 sm:col-span-2 md:py-2"
      >
        {form.processing ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

function ServiceOrderCard({
  order,
  open,
  onToggle,
  requestUrl,
  sendServiceOrderId,
}: {
  order: ServiceOrderItem;
  open: boolean;
  onToggle: () => void;
  requestUrl: string;
  // A case page posts every ask to the case URL and says which filing it's for;
  // a standalone order posts to its own URL.
  sendServiceOrderId: boolean;
}) {
  const [docsOpen, setDocsOpen] = useState(true);
  const pending = order.documents.filter((d) => d.status === "pending").length;

  return (
    <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-3.5 md:p-5">
      {/* Header doubles as the toggle so a long case collapses to one line per filing */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-2 text-left sm:gap-3"
      >
        <div className="min-w-0 flex-1">
          <div className="break-words text-[13.5px] font-semibold text-[#0A1F1C] md:text-[14px]">
            {order.service_name ?? order.reference}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#0A1F1C]/40">{order.reference}</div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusBadge label={order.paid ? "Paid" : "Unpaid"} tone={order.paid ? "green" : "gold"} />
            <StatusBadge label={STATUS_LABEL[order.status] ?? order.status} tone={STATUS_TONE[order.status] ?? "gray"} />
            {order.documents.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#0A1F1C]/45">
                <FileText size={12} /> {order.documents.length}
              </span>
            )}
            {pending > 0 && <StatusBadge label={`${pending} to review`} tone="gold" />}
          </div>
        </div>
        <Chevron open={open} />
      </button>

      {/* Kept mounted (hidden) so unsaved edits in the form survive a collapse */}
      <div className={open ? "" : "hidden"}>
        <OrderUpdateForm order={order} />

        {order.documents.length > 0 && (
          <div className="mt-4 border-t border-[#0A1F1C]/8 pt-3">
            <button
              type="button"
              onClick={() => setDocsOpen((v) => !v)}
              aria-expanded={docsOpen}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="text-[11px] font-medium uppercase tracking-wide text-[#0A1F1C]/40">
                Documents ({order.documents.length})
              </span>
              <Chevron open={docsOpen} />
            </button>
            <div className={`mt-2 space-y-2 ${docsOpen ? "" : "hidden"}`}>
              {order.documents.map((d) => (
                <DocumentRow key={d.id} doc={d} />
              ))}
            </div>
          </div>
        )}

        {order.status !== "completed" && order.status !== "cancelled" && (
          <RequestDocumentForm
            url={requestUrl}
            serviceOrderId={sendServiceOrderId ? order.id : undefined}
            requests={order.requests ?? []}
          />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------
export default function AdvisorCaseShow({ case: c }: { case: CaseDetail }) {
  const [note, setNote] = useState("");

  // Which filings are expanded. A lone filing starts open; on a longer case
  // only the ones needing attention (documents to review) do, so the page
  // opens short and the advisor expands what they need.
  const [openOrders, setOpenOrders] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(
      c.service_orders.map((o) => [
        o.id,
        c.service_orders.length === 1 || o.documents.some((d) => d.status === "pending"),
      ])
    )
  );
  const allOpen = c.service_orders.length > 0 && c.service_orders.every((o) => openOrders[o.id]);
  const setAllOrders = (value: boolean) =>
    setOpenOrders(Object.fromEntries(c.service_orders.map((o) => [o.id, value])));

  function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim() || !c.urls.notes) return;
    router.post(
      c.urls.notes,
      { content: note },
      { preserveScroll: true, onSuccess: () => setNote("") }
    );
  }

  // What "resolve" would complete: every filing still open. The server
  // re-checks all of this (AdvisorCaseController::completionBlocker) — this
  // just stops the click early and lets the advisor confirm knowingly.
  const toComplete = c.service_orders.filter((o) => o.status !== "completed" && o.status !== "cancelled");
  const unpaidToComplete = toComplete.filter((o) => !o.paid);
  const unreviewedDocs = [...toComplete.flatMap((o) => o.documents), ...(c.partial ? [] : c.case_documents)].filter(
    (d) => d.status !== "approved"
  ).length;

  function resolveCase() {
    if (!c.urls.resolve || unpaidToComplete.length > 0) return;
    let message =
      c.kind === "order"
        ? "Mark this order as completed?"
        : c.partial
          ? "Mark your open filings on this case as completed?"
          : "Mark every open filing on this case as completed?";
    if (unreviewedDocs > 0) {
      message += `\n\n${unreviewedDocs} document${unreviewedDocs === 1 ? " is" : "s are"} still pending review or rejected. Complete anyway?`;
    }
    if (!window.confirm(message)) return;
    router.patch(c.urls.resolve, unreviewedDocs > 0 ? { acknowledge_documents: true } : {}, { preserveScroll: true });
  }

  const allDocs = [...c.service_orders.flatMap((o) => o.documents), ...c.case_documents];
  const pendingDocs = allDocs.filter((d) => d.status === "pending").length;
  // What "Approve all" would approve: client uploads still waiting (staff-provided ones have nothing to review).
  const approvableDocs = allDocs.filter((d) => d.status === "pending" && d.source === "client").length;

  function approveAll() {
    if (approvableDocs === 0) return;
    if (!window.confirm(`Approve ${approvableDocs} document${approvableDocs === 1 ? "" : "s"} waiting for review?`)) return;
    router.patch(c.urls.approve_pending, {}, { preserveScroll: true });
  }
  const docsRequired = c.service_orders.reduce((sum, o) => sum + (o.documents_required || 0), 0);
  const docsUploaded = c.service_orders.reduce((sum, o) => sum + o.documents.length, 0);
  const filingsDone = c.service_orders.filter((o) => o.status === "completed").length;
  const isOpen = c.status !== "completed" && c.status !== "cancelled";

  return (
    <>
      <Head title={c.reference} />

      <Link
        href={route("admin.advisor.cases.index")}
        className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#373461] hover:underline"
      >
        <ArrowLeft size={14} /> My Cases
      </Link>

      {/* Header */}
      <div className="mb-4 flex flex-col gap-3 md:mb-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-all font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{c.reference}</h1>
            <StatusBadge label={STATUS_LABEL[c.status] ?? c.status} tone={STATUS_TONE[c.status] ?? "gray"} />
            {c.sla_status && isOpen && (
              <StatusBadge label={SLA_LABEL[c.sla_status] ?? c.sla_status} tone={SLA_TONE[c.sla_status] ?? "gray"} />
            )}
          </div>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">{c.service_name}</p>
        </div>

        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:flex lg:shrink-0 lg:items-center">
          <Link
            href={route("admin.advisor-chat.show", c.client_id)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0A1F1C]/12 bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#0A1F1C]/70 transition hover:bg-[#0A1F1C]/[0.03]"
          >
            <MessageSquare size={14} /> Message client
          </Link>
          {c.status !== "completed" && c.urls.resolve && (
            <button
              onClick={resolveCase}
              disabled={unpaidToComplete.length > 0}
              title={unpaidToComplete.length > 0 ? "Unpaid filings can't be completed" : undefined}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#373461] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#2C2A50] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#373461]"
            >
              <CheckCircle2 size={14} /> {c.kind === "order" ? "Mark order completed" : c.partial ? "Complete my filings" : "Mark case resolved"}
            </button>
          )}
        </div>
      </div>

      {isOpen && unpaidToComplete.length > 0 && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#FBF3E1] px-4 py-3 text-[12.5px] leading-snug text-[#8A6D1D] md:mb-5 md:text-[13px]">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>
            {unpaidToComplete.length === 1 ? "1 filing hasn't" : `${unpaidToComplete.length} filings haven't`} been paid for
            ({unpaidToComplete.map((o) => o.reference).join(", ")}), so{" "}
            {c.kind === "order" ? "this order" : "the case"} can&apos;t be marked completed yet.
          </span>
        </div>
      )}

      {c.partial && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#FBF3E1] px-4 py-3 text-[12.5px] leading-snug text-[#8A6D1D] md:mb-5 md:text-[13px]">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>
            You&apos;re assigned to some filings on this case. Only your filings are shown, and case-wide documents and notes
            stay with the case owner.
          </span>
        </div>
      )}

      {/* KPI row */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-5 md:gap-4 lg:grid-cols-4">
        <KpiCard
          icon={ClipboardList}
          label="Filings"
          value={`${filingsDone} / ${c.service_orders.length}`}
          sublabel="Completed"
          accent="#373461"
        />
        <KpiCard
          icon={FileText}
          label="Documents"
          value={`${docsUploaded} / ${docsRequired || "—"}`}
          sublabel="Uploaded of required"
          accent="#1D4ED8"
        />
        <KpiCard
          icon={FileSearch}
          label="Awaiting review"
          value={String(pendingDocs)}
          sublabel={pendingDocs > 0 ? "Approve or reject below" : "Nothing pending"}
          accent="#C9A227"
        />
        <KpiCard
          icon={Calendar}
          label={c.completed_at ? "Completed" : "Assigned"}
          value={formatDate(c.completed_at ?? c.created_at)}
          sublabel={c.completed_at ? `Opened ${formatDate(c.created_at)}` : "Date case was opened"}
          accent="#0B6E4F"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-3">
        {/* Client details — first on phones, right-hand column on desktop */}
        <aside className="order-first space-y-3 md:space-y-4 lg:order-2 lg:col-span-1">
          <SectionCard title="Client">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: tint("#373461", 0.12) }}>
                <UserRound size={18} style={{ color: "#373461" }} />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[13.5px] font-semibold text-[#0A1F1C]">{c.client.name ?? "—"}</div>
                <div className="text-[11.5px] text-[#0A1F1C]/40">Client</div>
              </div>
            </div>
            {(c.client.email || c.client.phone) && (
              <div className="mt-3 space-y-1.5 border-t border-[#0A1F1C]/8 pt-3 text-[12.5px] text-[#0A1F1C]/70">
                {c.client.email && (
                  <a href={`mailto:${c.client.email}`} className="flex items-center gap-2 break-all hover:text-[#373461]">
                    <Mail size={13} className="shrink-0 text-[#373461]" /> {c.client.email}
                  </a>
                )}
                {c.client.phone && (
                  <a href={`tel:${c.client.phone}`} className="flex items-center gap-2 hover:text-[#373461]">
                    <Phone size={13} className="shrink-0 text-[#373461]" /> {c.client.phone}
                  </a>
                )}
              </div>
            )}
          </SectionCard>

          {(c.proposed_name || c.proposed_domain) && (
            <SectionCard title="Proposed">
              <dl className="space-y-2 text-[12.5px]">
                {c.proposed_name && (
                  <div>
                    <dt className="text-[11px] text-[#0A1F1C]/40">Business name</dt>
                    <dd className="break-words font-medium text-[#0A1F1C]">{c.proposed_name}</dd>
                  </div>
                )}
                {c.proposed_domain && (
                  <div>
                    <dt className="text-[11px] text-[#0A1F1C]/40">Domain</dt>
                    <dd className="break-all font-medium text-[#0A1F1C]">{c.proposed_domain}</dd>
                  </div>
                )}
              </dl>
            </SectionCard>
          )}

          {c.intake.length > 0 && (
            <SectionCard title="Intake" subtitle="Answers the client gave when ordering" collapsible defaultOpen={c.intake.length <= 4}>
              <dl className="space-y-2.5">
                {c.intake.map((q, i) => (
                  <div key={i} className="text-[12.5px]">
                    <dt className="text-[11px] text-[#0A1F1C]/40">{q.label}</dt>
                    <dd className="break-words text-[#0A1F1C]">{q.answer ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </SectionCard>
          )}
        </aside>

        {/* Work area */}
        <div className="order-last min-w-0 space-y-3 md:space-y-4 lg:order-1 lg:col-span-2">
          <div>
            <div className="mb-2 flex items-center justify-between px-0.5">
              <div className="text-[14px] font-semibold text-[#0A1F1C]">{c.kind === "order" ? "Order" : "Filings"}</div>
              <div className="flex items-center gap-3">
                <div className="text-[11.5px] text-[#0A1F1C]/40">
                  {c.service_orders.length} filing{c.service_orders.length === 1 ? "" : "s"}
                </div>
                {approvableDocs > 1 && (
                  <button
                    type="button"
                    onClick={approveAll}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#373461] hover:underline"
                  >
                    <CheckCheck size={13} /> Approve all ({approvableDocs})
                  </button>
                )}
                {c.service_orders.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setAllOrders(!allOpen)}
                    className="text-[12px] font-semibold text-[#373461] hover:underline"
                  >
                    {allOpen ? "Collapse all" : "Expand all"}
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-3">
              {c.service_orders.map((o) => (
                <ServiceOrderCard
                  key={o.id}
                  order={o}
                  open={Boolean(openOrders[o.id])}
                  onToggle={() => setOpenOrders((prev) => ({ ...prev, [o.id]: !prev[o.id] }))}
                  requestUrl={c.urls.request_document}
                  sendServiceOrderId={c.kind === "engagement"}
                />
              ))}
            </div>
          </div>

          {c.case_documents.length > 0 && (
            <SectionCard
              title="Case documents"
              subtitle="Not tied to a single filing"
              collapsible
              badge={<StatusBadge label={String(c.case_documents.length)} tone="gray" />}
            >
              <div className="space-y-2">
                {c.case_documents.map((d) => (
                  <DocumentRow key={d.id} doc={d} />
                ))}
              </div>
            </SectionCard>
          )}

          {c.urls.request_case_document && (
            <SectionCard title="Case-wide documents" subtitle="Ask the client for something that isn't tied to one filing" collapsible defaultOpen={c.case_requests.length > 0}>
              <RequestDocumentForm
                url={c.urls.request_case_document}
                requests={c.case_requests}
                title="Ask for a case-wide document"
              />
            </SectionCard>
          )}

          {c.urls.notes && (
          <SectionCard
            title="Case notes"
            subtitle="Visible to you and admin"
            collapsible
            defaultOpen={c.notes.length <= 3}
            badge={c.notes.length > 0 ? <StatusBadge label={String(c.notes.length)} tone="gray" /> : undefined}
          >
            <form onSubmit={addNote} className="mb-4 flex flex-col gap-2 min-[480px]:flex-row">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a note for this case…"
                className={`${FIELD} min-w-0 flex-1`}
              />
              <button className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#373461] px-4 py-2.5 text-[12.5px] font-semibold text-white transition hover:bg-[#2C2A50] md:py-1.5">
                <Send size={13} /> Add note
              </button>
            </form>

            {c.notes.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl bg-[#0A1F1C]/[0.03] px-3 py-3 text-[12.5px] text-[#0A1F1C]/45">
                <StickyNote size={15} /> No notes yet.
              </div>
            ) : (
              <div className="space-y-3">
                {c.notes.map((n) => (
                  <div key={n.id} className="flex gap-2.5">
                    <span
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                      style={{ background: tint("#373461", 0.12), color: "#373461" }}
                    >
                      {(n.author_name ?? "You").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1 border-b border-[#0A1F1C]/6 pb-3 last:border-0 last:pb-0">
                      <p className="whitespace-pre-line break-words text-[13px] leading-snug text-[#0A1F1C]">{n.content}</p>
                      <p className="mt-0.5 text-[11px] text-[#0A1F1C]/40">
                        {n.author_name ?? "You"} · {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
          )}

          <SectionCard
            title="Activity"
            subtitle={c.partial ? "Changes to your filings" : "Who changed what, and when"}
            collapsible
            defaultOpen={false}
            badge={(c.activity ?? []).length > 0 ? <StatusBadge label={String(c.activity.length)} tone="gray" /> : undefined}
          >
            <ActivityTimeline activity={c.activity ?? []} />
          </SectionCard>
        </div>
      </div>
    </>
  );
}

AdvisorCaseShow.layout = {
  breadcrumbs: [
    { title: "My cases", href: "/admin/my-cases" },
    { title: "Case details", href: "#" },
  ],
};