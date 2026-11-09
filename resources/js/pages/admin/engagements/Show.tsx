import { Head, Link, router, useForm } from "@inertiajs/react";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import { AssignmentTermsFields, EditAssignmentTermsModal, today } from "@/components/admin/assignment-terms";
import Modal from "@/components/admin/modal";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";
import StatusBadge from "@/components/admin/status-badge";
import ActivityTimeline, { type ActivityItem } from "@/components/admin/activity-timeline";
import CaseDiscussion, { type DiscussionFiling, type DiscussionMessage } from "@/components/admin/case-discussion";
import RequestDocumentForm, { type DocumentRequestItem } from "@/components/admin/request-document-form";
import { Pencil, Trash2, Truck } from "lucide-react";
import { documentTypeLabel } from "@/lib/document-requirements";
import OrderIntakeCard, { type IntakeRow } from "@/components/client/order-intake-card";
import ClientCommentsPanel, { type CommentThreadData } from "@/components/admin/client-comments-panel";

const STATUSES = ["pending_payment", "in_progress", "completed", "cancelled"];
const SLA_OPTIONS = ["on_track", "at_risk", "breached"];

const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
};

const SLA_TONE: Record<string, string> = {
  on_track: "green",
  at_risk: "gold",
  breached: "red",
};

const DOCUMENT_STATUS_TONE: Record<string, string> = {
  pending: "gray",
  approved: "green",
  rejected: "red",
};

const QUOTE_STATUS_LABEL: Record<string, string> = {
  draft: "No invoice yet",
  submitted: "Awaiting review",
  approved: "Approved",
  returned: "Returned to vendor",
};

const QUOTE_STATUS_TONE: Record<string, string> = {
  draft: "gray",
  submitted: "gold",
  approved: "green",
  returned: "red",
};

const OBLIGATION_TONE: Record<string, string> = {
  upcoming: "blue",
  due_soon: "gold",
  overdue: "red",
  completed: "green",
};

interface AdvisorOption {
  id: number;
  name: string;
}

interface VendorOption {
  id: number;
  name: string;
}

interface Payment {
  id: number;
  status: string;
  provider: string;
  amount?: number;
  meta?: { submitted_transaction_ref?: string; proof?: { original_filename?: string } };
}

interface DocumentItem {
  id: number;
  type: string;
  description: string | null;
  status: string;
  original_filename?: string | null;
  created_at: string;
  source?: "client" | "staff";
  uploader?: { user?: { id: number; name: string } | null } | null;
}

interface QuoteLine {
  description: string;
  price: number | string;
}

interface VendorAssignment {
  id: number;
  status?: string;
  vendor?: VendorOption;
  quote_status?: "draft" | "submitted" | "approved" | "returned";
  quoted_amount?: number | string | null;
  quote_notes?: string | null;
  quote_lines?: QuoteLine[] | null;
  quote_review_notes?: string | null;
  acceptance_status?: "pending" | "accepted" | "declined" | null;
  due_at?: string | null;
  scope_notes?: string | null;
}

interface FilingOrder {
  id: number;
  reference: string;
  status: string;
  sub_status: string | null;
  amount: number | string | null;
  paid: boolean;
  refunded?: boolean;
  notes: string | null;
  service?: { id: number; name: string };
  advisor?: { id: number; user?: { id: number; name: string } } | null;
  documents?: DocumentItem[];
  payments?: Payment[];
}

interface ComplianceObligation {
  id: number;
  type: string;
  due_date: string | null;
  status: string;
}

interface CaseNote {
  id: number;
  content: string;
  author_name: string | null;
  created_at: string;
}

interface Engagement {
  id: number;
  reference: string;
  status: string;
  sla_status: string;
  amount: number | string;
  paid: boolean;
  refunded?: boolean;
  notes: string | null;
  created_at: string;
  documents_required: number;
  documents_uploaded: number;
  proposed_name: string | null;
  proposed_domain: string | null;
  client?: { id: number; name: string; email?: string; phone?: string };
  advisor?: { id: number; user?: { id: number; name: string } } | null;
  package?: { id: number; name: string; service_type: string };
  documents?: DocumentItem[];
  payments?: Payment[];
  complianceObligations?: ComplianceObligation[];
  caseNotes?: CaseNote[];
  serviceOrders?: FilingOrder[];
  vendor_assignment?: VendorAssignment | null;
}

interface ShowProps {
  engagement: Engagement;
  intake: IntakeRow[];
  // Threads the client started on this order's documents/answers.
  comment_threads: CommentThreadData[];
  // Audit trail — empty for vendors (admin/staff only, server-side).
  activity?: ActivityItem[];
  // Internal discussion with the advisors on the case — admin/staff only (can_discuss).
  can_discuss?: boolean;
  discussion?: DiscussionMessage[];
  discussion_filings?: DiscussionFiling[];
  // Documents asked of the client and still unanswered — admin/staff only (can_request_documents).
  can_request_documents?: boolean;
  document_requests?: DocumentRequestItem[];
  advisors: AdvisorOption[];
  vendors: VendorOption[];
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function naira(value: number | string | null | undefined): string {
  return `₦${Number(value ?? 0).toLocaleString()}`;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</div>
      <div className="mt-0.5 text-[13px] text-[#0A1F1C] md:mt-1 md:text-[14px]">{children ?? "—"}</div>
    </div>
  );
}

export default function Show({ engagement, intake, comment_threads, activity = [], can_discuss = false, discussion = [], discussion_filings = [], can_request_documents = false, document_requests = [], advisors, vendors }: ShowProps) {
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [editingTerms, setEditingTerms] = useState(false);

  const editForm = useForm({
    status: engagement.status,
    advisor_id: engagement.advisor?.id ? String(engagement.advisor.id) : "",
    sla_status: engagement.sla_status,
    notes: engagement.notes || "",
  });

  const noteForm = useForm({ content: "" });

  const assignForm = useForm({
    assignable_type: "engagement",
    assignable_id: String(engagement.id),
    vendor_id: engagement.vendor_assignment?.vendor?.id ? String(engagement.vendor_assignment.vendor.id) : "",
    due_at: "",
    scope_notes: "",
  });

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Advisor reassignment goes through its own capacity-checked
    // endpoint — same two-step submit Index.tsx uses — everything else
    // (bulk status, SLA, notes) goes through the general update endpoint.
    // Bulk status pushes onto every non-cancelled filing at once; prefer
    // the individual filing's own page below for a status change scoped
    // to just one of them.
    if (editForm.data.advisor_id && editForm.data.advisor_id !== (engagement.advisor?.id ? String(engagement.advisor.id) : "")) {
      router.patch(route("admin.engagements.assign-advisor", engagement.id), { advisor_id: editForm.data.advisor_id }, { preserveScroll: true });
    }

    editForm.patch(route("admin.engagements.update", engagement.id), {
      preserveScroll: true,
      onSuccess: () => setEditing(false),
    });
  }

  function submitAssign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    assignForm.post(route("admin.job-assignments.store"), {
      preserveScroll: true,
      onSuccess: () => setAssigning(false),
    });
  }

  function submitNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    noteForm.post(route("admin.engagements.notes.store", engagement.id), {
      preserveScroll: true,
      onSuccess: () => noteForm.reset(),
    });
  }

  function confirmPayment(payment: Payment) {
    if (confirm("Confirm this payment as received?")) {
      router.patch(route("admin.payments.confirm", payment.id), {}, { preserveScroll: true });
    }
  }

  function approveInvoice() {
    if (!engagement.vendor_assignment) return;
    if (!confirm("Approve this vendor's invoice? This locks it and counts it toward their disbursement total.")) return;
    router.patch(route("admin.job-assignments.quote.approve", engagement.vendor_assignment.id), {}, { preserveScroll: true });
  }

  function returnInvoice() {
    if (!engagement.vendor_assignment) return;
    const quote_review_notes = window.prompt("What should the vendor fix before resubmitting this invoice?");
    if (!quote_review_notes) return;
    router.patch(
      route("admin.job-assignments.quote.return", engagement.vendor_assignment.id),
      { quote_review_notes },
      { preserveScroll: true },
    );
  }

  function destroy() {
    if (confirm(`Delete engagement ${engagement.reference}? This removes every filing under it and can't be undone.`)) {
      router.delete(route("admin.engagements.destroy", engagement.id));
    }
  }

  const pendingPayment = engagement.payments?.find((p) => p.status === "pending");
  const successfulPayment = engagement.payments?.find((p) => p.status === "success");
  const anyUnpricedFiling = (engagement.serviceOrders ?? []).some(
    (o) => o.status !== "cancelled" && o.amount == null,
  );

  // Case-level documents (uploaded against the Engagement itself — the
  // wizard's package-questions step) plus each filing's own, tagged with
  // which filing they belong to so the two don't get mixed up.
  const caseDocuments = (engagement.documents ?? []).map((d) => ({ ...d, scope: null as string | null }));
  const filingDocuments = (engagement.serviceOrders ?? []).flatMap((o) =>
    (o.documents ?? []).map((d) => ({ ...d, scope: o.service?.name ?? o.reference })),
  );
  const allDocuments = [...caseDocuments, ...filingDocuments];

  return (
    <>
      <Head title={`Engagement — ${engagement.reference}`} />

      <div className="mb-4">
        <Link href={route("admin.engagements.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to engagements
        </Link>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2 md:mb-6">
            <div>
              <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{engagement.reference}</h1>
              <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
                {engagement.package?.name} · Requested {formatDate(engagement.created_at)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 md:gap-3">
              <StatusBadge label={engagement.sla_status} tone={SLA_TONE[engagement.sla_status]} />
              <StatusBadge label={engagement.status} tone={STATUS_TONE[engagement.status]} />
              <button
                onClick={() => setAssigning(true)}
                title="Assign vendor"
                aria-label="Assign vendor"
                className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
              >
                <Truck size={18} />
              </button>
              <button
                onClick={() => setEditing(true)}
                title="Edit engagement"
                aria-label="Edit engagement"
                className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
              >
                <Pencil size={18} />
              </button>
              <button
                onClick={destroy}
                title="Delete engagement"
                aria-label="Delete engagement"
                className="text-[#B3401F] hover:text-[#8f3118]"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>

          {!engagement.paid && anyUnpricedFiling && (
            <div className="mb-6 rounded-xl border border-[#0A1F1C]/8 p-4">
              <div className="mb-1 text-[13px] font-semibold text-[#8A6D1D]">Awaiting quote</div>
              <p className="text-[12.5px] text-[#0A1F1C]/50">
                At least one filing in this order is on a quote-per-job service with no price set yet. Open that
                filing to set its amount — the client can pay the whole order once every filing is priced.
              </p>
            </div>
          )}

          {!engagement.paid && !engagement.refunded && !anyUnpricedFiling && (
            <div className="mb-6 rounded-xl border border-[#0A1F1C]/8 p-4">
              <div className="mb-3 text-[13px] font-semibold text-[#0A1F1C]/70">
                Awaiting payment — {naira(engagement.amount)} due.
              </div>

              {pendingPayment ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#8A6D1D]">
                      {pendingPayment.provider === "paystack" ? "Card payment in progress" : "Awaiting confirmation"}
                    </p>
                    {pendingPayment.provider !== "paystack" && (
                      <p className="mt-1 text-[12px] text-[#0A1F1C]/50">
                        Ref submitted: {pendingPayment.meta?.submitted_transaction_ref ?? "—"}
                        {" · "}
                        {pendingPayment.meta?.proof ? (
                          <a
                            href={route("admin.payments.proof", pendingPayment.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-[#373461] hover:underline"
                          >
                            View proof of payment
                          </a>
                        ) : (
                          <span className="font-semibold text-[#B3401F]">No proof of payment uploaded</span>
                        )}
                      </p>
                    )}
                  </div>
                  {pendingPayment.provider !== "paystack" && (
                    <button
                      onClick={() => confirmPayment(pendingPayment)}
                      className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      Confirm payment
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-[13px] text-[#0A1F1C]/50">No payment has been submitted for this order yet.</p>
              )}
            </div>
          )}

          {engagement.refunded && (
            <div className="mb-6 rounded-xl border border-[#0A1F1C]/8 p-4">
              <span className="text-[13px] font-semibold text-[#8A6D1D]">Refunded</span>
              <p className="mt-1 text-[12px] text-[#0A1F1C]/50">
                The payment for this order was refunded. It is not payable again; record a new payment if the client pays again.
              </p>
            </div>
          )}

          {engagement.paid && successfulPayment && (
            <div className="mb-6 flex items-center justify-between rounded-xl border border-[#0A1F1C]/8 p-4">
              <span className="text-[13px] font-semibold text-[#373461]">Paid in full</span>
              <a
                href={route("admin.payments.invoice.download", successfulPayment.id)}
                className="text-[12px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C] hover:underline"
              >
                Download invoice
              </a>
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
            <Field label="Client">
              {engagement.client ? (
                <Link href={route("admin.clients.show", engagement.client.id)} className="text-[#373461] hover:underline">
                  {engagement.client.name}
                </Link>
              ) : (
                "—"
              )}
            </Field>
            <Field label="Package">{engagement.package?.name}</Field>
            <Field label="Amount">{naira(engagement.amount)}</Field>
            <Field label="Advisor">{engagement.advisor?.user?.name ?? "Not assigned"}</Field>
            <Field label="Vendor">
              {engagement.vendor_assignment?.vendor ? (
                <span className="flex items-center gap-2">
                  <Link
                    href={route("admin.vendors.show", engagement.vendor_assignment.vendor.id)}
                    className="font-medium text-[#373461] hover:underline"
                  >
                    {engagement.vendor_assignment.vendor.name}
                  </Link>
                  <Link
                    href={route("admin.vendor-chat.show", engagement.vendor_assignment.vendor.id)}
                    className="text-[11.5px] font-semibold text-[#0A1F1C]/40 hover:text-[#373461] hover:underline"
                  >
                    Message
                  </Link>
                </span>
              ) : (
                "Not assigned"
              )}
              {engagement.vendor_assignment?.status && (
                <span className="ml-1 text-[12px] capitalize text-[#0A1F1C]/50">
                  ({engagement.vendor_assignment.status.replace(/_/g, " ")})
                </span>
              )}
            </Field>
            <Field label="Scope & due date">
              {engagement.vendor_assignment ? (
                <span className="flex flex-col gap-1">
                  <span>
                    {engagement.vendor_assignment.due_at ? new Date(engagement.vendor_assignment.due_at).toLocaleDateString() : "No due date"}
                    {engagement.vendor_assignment.acceptance_status && (
                      <span className="ml-1 text-[12px] capitalize text-[#0A1F1C]/50">({engagement.vendor_assignment.acceptance_status})</span>
                    )}
                  </span>
                  {engagement.vendor_assignment.scope_notes && (
                    <span className="whitespace-pre-line text-[12.5px] text-[#0A1F1C]/60">{engagement.vendor_assignment.scope_notes}</span>
                  )}
                  {engagement.vendor_assignment.status !== "completed" && engagement.vendor_assignment.acceptance_status !== "declined" && (
                    <button
                      type="button"
                      onClick={() => setEditingTerms(true)}
                      className="w-fit text-[12px] font-semibold text-[#373461] hover:underline"
                    >
                      Edit scope & due date
                    </button>
                  )}
                </span>
              ) : (
                "Not assigned"
              )}
            </Field>
            <Field label="Documents">
              {engagement.documents_uploaded} / {engagement.documents_required} uploaded
            </Field>
          </div>

          {(engagement.proposed_name || engagement.proposed_domain) && (
            <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
              {engagement.proposed_name && <Field label="Proposed name">{engagement.proposed_name}</Field>}
              {engagement.proposed_domain && <Field label="Proposed domain">{engagement.proposed_domain}</Field>}
            </div>
          )}
        </div>

        {(engagement.serviceOrders ?? []).length > 0 && (
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <div className="mb-4 text-[13px] font-semibold text-[#0A1F1C]">Filings in this order</div>
            <div className="space-y-2">
              {(engagement.serviceOrders ?? []).map((so) => (
                <Link
                  key={so.id}
                  href={route("admin.service-orders.show", so.id)}
                  className="flex items-center justify-between rounded-xl border border-[#0A1F1C]/8 p-3 hover:border-[#373461]/30"
                >
                  <div>
                    <p className="text-[13.5px] font-medium text-[#0A1F1C]">{so.service?.name ?? so.reference}</p>
                    <p className="text-[11px] text-[#0A1F1C]/40">
                      {so.reference} · {so.advisor?.user?.name ?? "Not assigned"} ·{" "}
                      {so.amount == null ? "Awaiting quote" : naira(so.amount)}
                      {so.paid ? " · Paid" : so.refunded ? " · Refunded" : ""}
                      {so.sub_status ? ` · ${so.sub_status.replace(/_/g, " ")}` : ""}
                    </p>
                  </div>
                  <StatusBadge label={so.status} tone={STATUS_TONE[so.status]} />
                </Link>
              ))}
            </div>
          </div>
        )}

        <OrderIntakeCard intake={intake} />

        <ClientCommentsPanel
          orderId={engagement.id}
          postRoute="admin.engagements.comments.store"
          threads={comment_threads ?? []}
        />

        {(engagement.complianceObligations ?? []).length > 0 && (
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <div className="mb-4 text-[13px] font-semibold text-[#0A1F1C]">Compliance obligations</div>
            <div className="space-y-2">
              {(engagement.complianceObligations ?? []).map((o) => (
                <div key={o.id} className="flex items-center justify-between text-[13.5px] text-[#0A1F1C]">
                  <span>
                    {o.type.replace(/_/g, " ")}
                    {o.due_date && <span className="text-[#0A1F1C]/50"> — due {formatDate(o.due_date)}</span>}
                  </span>
                  <StatusBadge label={o.status} tone={OBLIGATION_TONE[o.status]} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Vendor's invoice — itemized quote lines submitted from their
            "My Jobs" detail page. Admin approves (locks it in, counts
            toward disbursement) or returns it with feedback. */}
        {engagement.vendor_assignment && engagement.vendor_assignment.quote_status !== "draft" && (
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-[13px] font-semibold text-[#0A1F1C]">Vendor invoice</div>
              <StatusBadge
                label={QUOTE_STATUS_LABEL[engagement.vendor_assignment.quote_status ?? "draft"]}
                tone={QUOTE_STATUS_TONE[engagement.vendor_assignment.quote_status ?? "draft"]}
              />
            </div>

            {engagement.vendor_assignment.quote_lines && engagement.vendor_assignment.quote_lines.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-[#0A1F1C]/8">
                <table className="table-scroll w-full text-left text-[13px]">
                  <thead className="bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                    <tr>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2 text-right">Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {engagement.vendor_assignment.quote_lines.map((line, i) => (
                      <tr key={i} className="border-t border-[#0A1F1C]/6">
                        <td className="px-3 py-2 text-[#0A1F1C]/80">{line.description}</td>
                        <td className="px-3 py-2 text-right text-[#0A1F1C]/80">{naira(line.price)}</td>
                      </tr>
                    ))}
                    <tr className="border-t border-[#0A1F1C]/8 font-semibold">
                      <td className="px-3 py-2">Total</td>
                      <td className="px-3 py-2 text-right">{naira(engagement.vendor_assignment.quoted_amount)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {engagement.vendor_assignment.quote_notes && (
              <p className="mt-2 text-[12.5px] text-[#0A1F1C]/60">Note from vendor: {engagement.vendor_assignment.quote_notes}</p>
            )}

            {engagement.vendor_assignment.quote_status === "returned" && engagement.vendor_assignment.quote_review_notes && (
              <p className="mt-2 text-[12.5px] text-[#B3401F]">Sent back: {engagement.vendor_assignment.quote_review_notes}</p>
            )}

            {engagement.vendor_assignment.quote_status === "submitted" && (
              <div className="mt-3 flex gap-2">
                <button onClick={approveInvoice} className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white">
                  Approve invoice
                </button>
                <button
                  onClick={returnInvoice}
                  className="rounded-lg border border-[#B3401F]/30 px-2.5 py-1 text-[12px] md:px-3 md:py-1.5 md:text-[12.5px] font-semibold text-[#B3401F]"
                >
                  Return for changes
                </button>
              </div>
            )}
          </div>
        )}

        {/* Documents — case-level (uploaded at the wizard's package-
            questions step) plus each filing's own, each tagged with who
            provided it (Document::source()) and, for a filing's document,
            which filing it belongs to. */}
        {allDocuments.length > 0 && (
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Documents</div>
            <div className="space-y-2">
              {allDocuments.map((d) => {
                const isStaff = d.source === "staff";
                const meta = [
                  isStaff ? `Uploaded by ${d.uploader?.user?.name ?? "team"}` : "Submitted by client",
                  d.scope,
                  formatDate(d.created_at),
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-[#0A1F1C]/8 p-3">
                    <div>
                      <a
                        href={route("admin.documents.preview", d.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[13.5px] font-medium text-[#373461] hover:underline"
                      >
                        {d.description || documentTypeLabel(d.type)}
                      </a>
                      <div className="text-[11px] text-[#0A1F1C]/40">{meta}</div>
                    </div>
                    <StatusBadge label={d.status} tone={DOCUMENT_STATUS_TONE[d.status]} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
          {/* Shared working log for this case — the assigned advisor's
              own entries (written from their case view) and admin's own
              (written right here). */}
          <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Case notes</div>

          {(engagement.caseNotes ?? []).length > 0 && (
            <div className="mb-4 space-y-3">
              {(engagement.caseNotes ?? []).map((n) => (
                <div key={n.id} className="text-[13px]">
                  <p className="text-[#0A1F1C]/80">{n.content}</p>
                  <p className="mt-0.5 text-[11px] text-[#0A1F1C]/40">
                    {n.author_name ?? "Unknown"} · {formatDate(n.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={submitNote} className="flex items-start gap-2">
            <textarea
              value={noteForm.data.content}
              onChange={(e) => noteForm.setData("content", e.target.value)}
              placeholder="Add a note for this case…"
              rows={2}
              className="flex-1 rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13px] outline-none focus:border-[#373461]"
            />
            <button
              disabled={noteForm.processing || !noteForm.data.content.trim()}
              className="rounded-lg bg-[#373461] px-3 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
            >
              {noteForm.processing ? "Adding…" : "Add note"}
            </button>
          </form>
          {noteForm.errors.content && <p className="mt-1 text-[11px] text-[#B3401F]">{noteForm.errors.content}</p>}
        </div>

        {engagement.notes && (
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Notes</div>
            <p className="mt-1 text-[14px] text-[#0A1F1C]/80">{engagement.notes}</p>
          </div>
        )}

        {can_request_documents && (
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <div className="mb-1 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Documents from the client</div>
            <p className="text-[12.5px] text-[#0A1F1C]/55">
              Ask for something that isn&apos;t one of the standard slots. The client is notified and uploads it from their order page.
            </p>
            <RequestDocumentForm
              url={`/admin/engagements/${engagement.id}/document-requests`}
              filings={discussion_filings}
              requests={document_requests}
            />
          </div>
        )}

        {can_discuss && (
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Discussion with the advisors</div>
            <CaseDiscussion
              messages={discussion}
              postUrl={`/admin/engagements/${engagement.id}/discussion`}
              filings={discussion_filings}
            />
          </div>
        )}

        {activity.length > 0 && (
          <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
            <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Activity</div>
            <ActivityTimeline activity={activity} />
          </div>
        )}
      </div>

      {editing && (
        <Modal title={`Edit ${engagement.reference}`} onClose={() => setEditing(false)}>
          <form onSubmit={submitEdit} className="space-y-4">
            <div>
              <FloatingSelect
                id="show-engagement-status"
                label="Status"
                value={editForm.data.status}
                onChange={(e) => editForm.setData("status", e.target.value)}
                error={editForm.errors.status}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, " ")}
                  </option>
                ))}
              </FloatingSelect>
              <p className="mt-1 text-[12px] text-[#0A1F1C]/40">Applies to every filing in this order that isn't cancelled.</p>
            </div>
            <FloatingSelect
              id="show-engagement-advisor"
              label="Advisor"
              value={editForm.data.advisor_id}
              onChange={(e) => editForm.setData("advisor_id", e.target.value)}
              error={editForm.errors.advisor_id}
            >
              <option value="">Not assigned</option>
              {advisors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </FloatingSelect>
            <FloatingSelect
              id="show-engagement-sla"
              label="SLA status"
              value={editForm.data.sla_status}
              onChange={(e) => editForm.setData("sla_status", e.target.value)}
              error={editForm.errors.sla_status}
            >
              {SLA_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </FloatingSelect>
            <FloatingTextarea
              id="show-engagement-notes"
              label="Notes"
              rows={3}
              value={editForm.data.notes}
              onChange={(e) => editForm.setData("notes", e.target.value)}
              error={editForm.errors.notes}
            />
            <button disabled={editForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {editForm.processing ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}

      {assigning && (
        <Modal title={`Assign vendor — ${engagement.reference}`} onClose={() => setAssigning(false)}>
          <form onSubmit={submitAssign} className="space-y-4">
            <FloatingSelect
              id="show-engagement-vendor"
              label="Vendor"
              value={assignForm.data.vendor_id}
              onChange={(e) => assignForm.setData("vendor_id", e.target.value)}
              error={assignForm.errors.vendor_id}
            >
              <option value="">Select vendor…</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </FloatingSelect>
            <AssignmentTermsFields
              idPrefix="show-engagement"
              dueAt={assignForm.data.due_at}
              scopeNotes={assignForm.data.scope_notes}
              onDueAt={(v) => assignForm.setData("due_at", v)}
              onScopeNotes={(v) => assignForm.setData("scope_notes", v)}
              errors={assignForm.errors}
              minDate={today()}
            />
            <button disabled={assignForm.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px] text-white disabled:opacity-50">
              {assignForm.processing ? "Saving…" : "Assign vendor"}
            </button>
          </form>
        </Modal>
      )}

      {editingTerms && engagement.vendor_assignment && (
        <EditAssignmentTermsModal
          assignment={engagement.vendor_assignment}
          title={`Scope & due date — ${engagement.reference}`}
          onClose={() => setEditingTerms(false)}
        />
      )}
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "Engagements", href: "/admin/engagements" },
    { title: "Engagement details", href: "#" },
  ],
};
