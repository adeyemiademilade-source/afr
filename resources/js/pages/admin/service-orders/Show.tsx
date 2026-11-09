import { Head, Link, router, useForm } from "@inertiajs/react";
import { FormEvent, useState } from "react";
import { route } from "ziggy-js";
import { AssignmentTermsFields, EditAssignmentTermsModal, today } from "@/components/admin/assignment-terms";
import Modal from "@/components/admin/modal";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/admin/floating-field";
import StatusBadge from "@/components/admin/status-badge";
import ActivityTimeline, { type ActivityItem } from "@/components/admin/activity-timeline";
import CaseDiscussion, { type DiscussionMessage } from "@/components/admin/case-discussion";
import RequestDocumentForm, { type DocumentRequestItem } from "@/components/admin/request-document-form";
import { Pencil, Trash2, Truck } from "lucide-react";
import { documentTypeLabel } from "@/lib/document-requirements";
import { formatDate } from "@/lib/order-status";
import OrderIntakeCard, { type IntakeRow } from "@/components/client/order-intake-card";
import ClientCommentsPanel, { type CommentThreadData } from "@/components/admin/client-comments-panel";

const STATUSES = ["pending_payment", "in_progress", "completed", "cancelled"];

const STATUS_TONE: Record<string, string> = {
  pending_payment: "gold",
  in_progress: "blue",
  completed: "green",
  cancelled: "red",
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

interface Advisor {
  id: number;
  name: string;
}

interface Vendor {
  id: number;
  name: string;
}

interface Payment {
  id: number;
  status: string;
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
  // Document::source() — 'staff' for anything admin/advisor uploaded for
  // the client, 'client' for the client's own submissions.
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
  vendor?: Vendor;
  quote_status?: "draft" | "submitted" | "approved" | "returned";
  quoted_amount?: number | string | null;
  quote_notes?: string | null;
  quote_lines?: QuoteLine[] | null;
  quote_review_notes?: string | null;
  acceptance_status?: "pending" | "accepted" | "declined" | null;
  due_at?: string | null;
  scope_notes?: string | null;
  quoted_at?: string | null;
  quote_reviewed_at?: string | null;
}

interface ServiceOrder {
  id: number;
  reference: string;
  status: string;
  amount: number | null;
  paid: boolean;
  refunded?: boolean;
  notes: string | null;
  created_at: string;
  client?: { id: number; name: string };
  advisor?: { id: number; user?: { id: number; name: string } } | null;
  service?: { id: number; name: string; price: number | null };
  engagement?: { id: number; reference: string } | null;
  payments?: Payment[];
  documents?: DocumentItem[];
  vendor_assignment?: VendorAssignment | null;
}

interface ShowProps {
  order: ServiceOrder;
  intake: IntakeRow[];
  comment_threads: CommentThreadData[];
  // Audit trail — empty for vendors (admin/staff only, server-side).
  activity?: ActivityItem[];
  // Internal discussion about this order — admin/staff only (can_discuss).
  can_discuss?: boolean;
  discussion?: DiscussionMessage[];
  // Documents asked of the client and still unanswered — admin/staff only (can_request_documents).
  can_request_documents?: boolean;
  document_requests?: DocumentRequestItem[];
  vendors: Vendor[];
  advisors: Advisor[];
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">{label}</div>
      <div className="mt-0.5 text-[13px] text-[#0A1F1C] md:mt-1 md:text-[14px]">{children ?? "—"}</div>
    </div>
  );
}

export default function Show({ order, intake, comment_threads, activity = [], can_discuss = false, discussion = [], can_request_documents = false, document_requests = [], vendors, advisors }: ShowProps) {
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [editingTerms, setEditingTerms] = useState(false);

  const editForm = useForm({
    status: order.status,
    advisor_id: order.advisor?.id ? String(order.advisor.id) : "",
    notes: order.notes || "",
    amount: order.amount == null ? "" : String(order.amount),
  });

  const assignForm = useForm({
    assignable_type: "service-order",
    assignable_id: String(order.id),
    vendor_id: order.vendor_assignment?.vendor?.id ? String(order.vendor_assignment.vendor.id) : "",
    due_at: "",
    scope_notes: "",
  });

  function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Only send 'amount' once staff has actually entered a quote — see
    // the matching comment in service-orders/Index.tsx.
    editForm.transform((data) => (data.amount === "" ? { status: data.status, advisor_id: data.advisor_id, notes: data.notes } : data));

    editForm.patch(route("admin.service-orders.update", order.id), {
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

  function confirmPayment(payment: Payment) {
    if (confirm("Confirm this payment as received?")) {
      router.patch(route("admin.payments.confirm", payment.id), {}, { preserveScroll: true });
    }
  }

  function approveInvoice() {
    if (!order.vendor_assignment) return;
    if (!confirm("Approve this vendor's invoice? This locks it and counts it toward their disbursement total.")) return;
    router.patch(route("admin.job-assignments.quote.approve", order.vendor_assignment.id), {}, { preserveScroll: true });
  }

  function returnInvoice() {
    if (!order.vendor_assignment) return;
    const quote_review_notes = window.prompt("What should the vendor fix before resubmitting this invoice?");
    if (!quote_review_notes) return;
    router.patch(
      route("admin.job-assignments.quote.return", order.vendor_assignment.id),
      { quote_review_notes },
      { preserveScroll: true }
    );
  }

  function destroy() {
    if (confirm(`Delete service order ${order.reference}? This can't be undone.`)) {
      router.delete(route("admin.service-orders.destroy", order.id));
    }
  }

  const pendingPayment = order.payments?.find((p) => p.status === "pending");
  const successfulPayment = order.payments?.find((p) => p.status === "success");

  return (
    <>
      <Head title={`Service Order — ${order.reference}`} />

      <div className="mb-4">
        <Link href={route("admin.service-orders.index")} className="text-[13px] font-semibold text-[#0A1F1C]/60 hover:text-[#0A1F1C]">
          ← Back to service orders
        </Link>
      </div>

      <div className="rounded-2xl border border-[#0A1F1C]/8 bg-white p-4 md:p-6">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2 md:mb-6">
          <div>
            <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">{order.reference}</h1>
            <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">Requested {formatDate(order.created_at)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 md:gap-3">
            <StatusBadge label={order.status} tone={STATUS_TONE[order.status]} />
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
              title="Edit service order"
              aria-label="Edit service order"
              className="text-[#0A1F1C]/60 hover:text-[#0A1F1C]"
            >
              <Pencil size={18} />
            </button>
            <button
              onClick={destroy}
              title="Delete service order"
              aria-label="Delete service order"
              className="text-[#B3401F] hover:text-[#8f3118]"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        {!order.paid && order.status === "pending_payment" && order.amount == null && (
          <div className="mb-6 rounded-xl border border-[#0A1F1C]/8 p-4">
            <div className="mb-1 text-[13px] font-semibold text-[#8A6D1D]">Awaiting quote</div>
            <p className="text-[12.5px] text-[#0A1F1C]/50">
              This is a quote-per-job service. Edit the order to set the amount once you've assessed the work — the
              client will be notified and can then pay.
            </p>
          </div>
        )}

        {!order.paid && order.status === "pending_payment" && order.amount != null && (
          <div className="mb-6 rounded-xl border border-[#0A1F1C]/8 p-4">
            <div className="mb-3 text-[13px] font-semibold text-[#0A1F1C]/70">
              Awaiting payment — ₦{Number(order.amount).toLocaleString()} due.
            </div>

            {pendingPayment ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13.5px] font-semibold text-[#8A6D1D]">Awaiting confirmation</p>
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
                </div>
                <button
                  onClick={() => confirmPayment(pendingPayment)}
                  className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
                >
                  Confirm payment
                </button>
              </div>
            ) : (
              <p className="text-[13px] text-[#0A1F1C]/50">No payment has been submitted for this order yet.</p>
            )}
          </div>
        )}

        <div className="mb-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Client">{order.client?.name}</Field>
          <Field label="Service">{order.service?.name}</Field>
          <Field label="Amount">{order.amount == null ? "Awaiting quote" : `₦${Number(order.amount).toLocaleString()}`}</Field>
          <Field label="Engagement">{order.engagement?.reference ?? "Standalone"}</Field>
          <Field label="Advisor">{order.advisor?.user?.name ?? "Not assigned"}</Field>
          <Field label="Vendor">
            {order.vendor_assignment?.vendor ? (
              <span className="flex items-center gap-2">
                <Link
                  href={route("admin.vendors.show", order.vendor_assignment.vendor.id)}
                  className="font-medium text-[#373461] hover:underline"
                >
                  {order.vendor_assignment.vendor.name}
                </Link>
                <Link
                  href={route("admin.vendor-chat.show", order.vendor_assignment.vendor.id)}
                  className="text-[11.5px] font-semibold text-[#0A1F1C]/40 hover:text-[#373461] hover:underline"
                >
                  Message
                </Link>
              </span>
            ) : (
              "Not assigned"
            )}
            {order.vendor_assignment?.status && (
              <span className="ml-1 text-[12px] capitalize text-[#0A1F1C]/50">
                ({order.vendor_assignment.status.replace(/_/g, " ")})
              </span>
            )}
          </Field>
          <Field label="Scope & due date">
            {order.vendor_assignment ? (
              <span className="flex flex-col gap-1">
                <span>
                  {order.vendor_assignment.due_at ? new Date(order.vendor_assignment.due_at).toLocaleDateString() : "No due date"}
                  {order.vendor_assignment.acceptance_status && (
                    <span className="ml-1 text-[12px] capitalize text-[#0A1F1C]/50">({order.vendor_assignment.acceptance_status})</span>
                  )}
                </span>
                {order.vendor_assignment.scope_notes && (
                  <span className="whitespace-pre-line text-[12.5px] text-[#0A1F1C]/60">{order.vendor_assignment.scope_notes}</span>
                )}
                {order.vendor_assignment.status !== "completed" && order.vendor_assignment.acceptance_status !== "declined" && (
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
        </div>

        <div className="mb-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#0A1F1C]/8 pt-4 md:gap-6 md:pt-6 sm:grid-cols-3">
          <Field label="Paid">
            {order.paid ? (
              <div className="flex items-center gap-2">
                <span>Yes</span>
                {successfulPayment && (
                  <a
                    href={route("admin.payments.invoice.download", successfulPayment.id)}
                    className="text-[12px] font-semibold text-[#0A1F1C]/50 hover:text-[#0A1F1C] hover:underline"
                  >
                    Download invoice
                  </a>
                )}
              </div>
            ) : order.refunded ? (
              <span className="font-semibold text-[#8A6D1D]">Refunded</span>
            ) : (
              "No"
            )}
          </Field>
        </div>

        <OrderIntakeCard intake={intake} />

        <ClientCommentsPanel orderId={order.id} postRoute="admin.service-orders.comments.store" threads={comment_threads ?? []} />

        {/* Documents — collected at wizard submission (required slots +
            client-added extras) or afterward via the order's own upload
            flow. Description shown as the primary label for client-added
            extras (which have no predefined type to fall back on);
            required-slot documents show their type via documentTypeLabel,
            same helper the admin depository index uses. Each row is
            tagged by who provided it (Document::source()) so admin can
            tell what the client submitted apart from what the team
            uploaded for them. */}
        {order.documents && order.documents.length > 0 && (
          <div className="mb-6 border-t border-[#0A1F1C]/8 pt-6">
            <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Documents</div>
            <div className="space-y-2">
              {order.documents.map((d) => {
                const isStaff = d.source === "staff";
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
                      <div className="text-[11px] text-[#0A1F1C]/40">
                        {isStaff
                          ? `Uploaded by ${d.uploader?.user?.name ?? "team"} · ${formatDate(d.created_at)}`
                          : d.description
                            ? `Submitted by client · ${documentTypeLabel(d.type)}`
                            : `Submitted by client · ${formatDate(d.created_at)}`}
                      </div>
                    </div>
                    <StatusBadge label={d.status} tone={DOCUMENT_STATUS_TONE[d.status]} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Vendor's invoice — itemized quote lines submitted from their
            "My Jobs" detail page (VendorJobController::submitQuote).
            Admin approves (locks it in, counts toward disbursement) or
            returns it with feedback for the vendor to fix. */}
        {order.vendor_assignment && order.vendor_assignment.quote_status !== "draft" && (
          <div className="mb-6 border-t border-[#0A1F1C]/8 pt-6">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Vendor invoice</div>
              <StatusBadge
                label={QUOTE_STATUS_LABEL[order.vendor_assignment.quote_status ?? "draft"]}
                tone={QUOTE_STATUS_TONE[order.vendor_assignment.quote_status ?? "draft"]}
              />
            </div>

            {order.vendor_assignment.quote_lines && order.vendor_assignment.quote_lines.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-[#0A1F1C]/8">
                <table className="table-scroll w-full text-left text-[13px]">
                  <thead className="bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
                    <tr>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2 text-right">Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.vendor_assignment.quote_lines.map((line, i) => (
                      <tr key={i} className="border-t border-[#0A1F1C]/6">
                        <td className="px-3 py-2 text-[#0A1F1C]/80">{line.description}</td>
                        <td className="px-3 py-2 text-right text-[#0A1F1C]/80">
                          ₦{Number(line.price).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-[#0A1F1C]/8 font-semibold">
                      <td className="px-3 py-2">Total</td>
                      <td className="px-3 py-2 text-right">
                        ₦{Number(order.vendor_assignment.quoted_amount ?? 0).toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {order.vendor_assignment.quote_notes && (
              <p className="mt-2 text-[12.5px] text-[#0A1F1C]/60">Note from vendor: {order.vendor_assignment.quote_notes}</p>
            )}

            {order.vendor_assignment.quote_status === "returned" && order.vendor_assignment.quote_review_notes && (
              <p className="mt-2 text-[12.5px] text-[#B3401F]">
                Sent back: {order.vendor_assignment.quote_review_notes}
              </p>
            )}

            {order.vendor_assignment.quote_status === "submitted" && (
              <div className="mt-3 flex gap-2">
                <button
                  onClick={approveInvoice}
                  className="rounded-lg bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white"
                >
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

        {order.notes && (
          <div className="border-t border-[#0A1F1C]/8 pt-6">
            <div className="text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Notes</div>
            <p className="mt-1 text-[14px] text-[#0A1F1C]/80">{order.notes}</p>
          </div>
        )}

        {can_request_documents && (
          <div className="border-t border-[#0A1F1C]/8 pt-6">
            <div className="mb-1 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Documents from the client</div>
            <p className="text-[12.5px] text-[#0A1F1C]/55">
              Ask for something that isn&apos;t one of the standard slots. The client is notified and uploads it from their order page.
            </p>
            <RequestDocumentForm
              url={`/admin/service-orders/${order.id}/document-requests`}
              requests={document_requests}
            />
          </div>
        )}

        {can_discuss && (
          <div className="border-t border-[#0A1F1C]/8 pt-6">
            <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Discussion with the advisor</div>
            <CaseDiscussion messages={discussion} postUrl={`/admin/service-orders/${order.id}/discussion`} />
          </div>
        )}

        {activity.length > 0 && (
          <div className="border-t border-[#0A1F1C]/8 pt-6">
            <div className="mb-3 text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">Activity</div>
            <ActivityTimeline activity={activity} />
          </div>
        )}
      </div>

      {editing && (
        <Modal title={`Edit ${order.reference}`} onClose={() => setEditing(false)}>
          <form onSubmit={submitEdit} className="space-y-4">
            <FloatingSelect
              id="show-order-status"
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
            <FloatingSelect
              id="show-order-advisor"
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
            <div>
              <FloatingInput
                id="show-order-amount"
                label={order.amount == null ? "Set quote (₦)" : "Amount (₦)"}
                type="number"
                step="0.01"
                value={editForm.data.amount}
                onChange={(e) => editForm.setData("amount", e.target.value)}
                error={editForm.errors.amount}
              />
              {order.amount == null && (
                <p className="mt-1 text-[12px] text-[#0A1F1C]/40">
                  This order is on a quote-per-job service. Set the amount once you've assessed the work.
                </p>
              )}
            </div>
            <FloatingTextarea
              id="show-order-notes"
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
        <Modal title={`Assign vendor — ${order.reference}`} onClose={() => setAssigning(false)}>
          <form onSubmit={submitAssign} className="space-y-4">
            <FloatingSelect
              id="show-order-vendor"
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
              idPrefix="show-order"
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

      {editingTerms && order.vendor_assignment && (
        <EditAssignmentTermsModal
          assignment={order.vendor_assignment}
          title={`Scope & due date — ${order.reference}`}
          onClose={() => setEditingTerms(false)}
        />
      )}
    </>
  );
}

Show.layout = {
  breadcrumbs: [
    { title: "Service orders", href: "/admin/service-orders" },
    { title: "Order details", href: "#" },
  ],
};